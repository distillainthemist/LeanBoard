// A card's focus stays on a topic that is reworded (2026-12-29).
import { describe, expect, it } from "vitest";
import { emptyDraft, parseWizardDraft, serializeWizardDraft, topicsReworded, topicsTyped, WizardDraft } from "../../../controls/MeetingWizard/types";
import { focusForTopic, focusOnTopics, parseTopicFocus, serializeTopicFocus } from "../../../shared/schema/topicFocus";
import { topicForDate, topicThings } from "../../../shared/schema/recurrence";

const weekly = (weekTopics: string[], extra: object = {}): string => JSON.stringify({ title: "Weekly", config: { category: "weekly", daysOfWeek: "Mon", weekTopics, ...extra } });
let n = 0;
const mint = () => `tp${++n}`;
const week = (d: WizardDraft, i: number, to: string) => topicsTyped(d, () => (d.weekTopics[i] = to), mint);
const PLAIN = '{"Safety":["s1"],"Quality":["q1","q2"],"":["x"]}';

describe("the stored focus", () => {
  it("reads what every build wrote, and never throws", () => {
    expect(parseTopicFocus('{"Safety":["s1"],"bad":"x"}')).toEqual([{ topic: "Safety", pillars: ["s1"] }]);
    expect(parseTopicFocus("{oops")).toEqual([]);
    expect(parseTopicFocus(undefined)).toEqual([]);
  });
  it("keeps the shape an older build reads, the ids beside it", () => {
    const raw = serializeTopicFocus([{ topic: "Safety", id: "t:safety", pillars: ["s1"] }, { topic: "Empty", id: "e", pillars: [] }]);
    expect(JSON.parse(raw)).toEqual({ Safety: ["s1"], "@ids": { Safety: "t:safety" } });
    expect(parseTopicFocus(raw)).toEqual([{ topic: "Safety", id: "t:safety", pillars: ["s1"] }]);
    expect(serializeTopicFocus([])).toBe("");
  });
  it("matches loosely; no topic is its own row; unknown = every pillar", () => {
    const list = parseTopicFocus(PLAIN);
    const topics = [{ name: "Safety" }, { name: "Delivery" }];
    expect(focusForTopic(list, topics, " safety ")).toEqual(["s1"]);
    expect(focusForTopic(list, topics, "")).toEqual(["x"]);
    expect(focusForTopic(list, topics, "Delivery")).toBeNull();
    expect(focusOnTopics(list, topics).lost.map((f) => f.topic)).toEqual(["Quality"]);
  });
});

describe("a topic reworded in the meeting's settings", () => {
  const open = () => parseWizardDraft(weekly(["Safety", "Quality", "Safety"]));

  it("keeps the card's focus, one stored before topics had ids included", () => {
    const d = open();
    week(d, 1, "Quality & waste");
    const raw = serializeWizardDraft(d);
    expect(topicForDate(raw, "2026-12-14")).toBe("Quality & waste");
    expect(focusForTopic(parseTopicFocus(PLAIN), topicThings(raw), "Quality & waste")).toEqual(["q1", "q2"]);
  });
  it("is followed through a second rewording, and a save and reopening between", () => {
    const d = open();
    week(d, 1, "Waste");
    const again = parseWizardDraft(serializeWizardDraft(d));
    week(again, 1, "Yield");
    expect(focusForTopic(parseTopicFocus(PLAIN), topicThings(serializeWizardDraft(again)), "Yield")).toEqual(["q1", "q2"]);
  });
  it("a topic that still stands in another week was not reworded: the new word is new", () => {
    const d = open();
    week(d, 2, "Cost");
    const topics = topicThings(serializeWizardDraft(d));
    expect(focusForTopic(parseTopicFocus(PLAIN), topics, "Cost")).toBeNull();
    expect(focusForTopic(parseTopicFocus(PLAIN), topics, "Safety")).toEqual(["s1"]);
  });
  it("two weeks that change places keep their own focus", () => {
    const d = parseWizardDraft(weekly(["Safety", "Quality"]));
    topicsTyped(d, () => (d.weekTopics = ["Quality", "Safety"]), mint);
    const topics = topicThings(serializeWizardDraft(d));
    expect(focusForTopic(parseTopicFocus(PLAIN), topics, "Quality")).toEqual(["q1", "q2"]);
  });
  it("a new topic given a word another had before does not take its focus, once the card is saved", () => {
    const d = open();
    week(d, 1, "Waste");
    week(d, 3, "Quality");
    const topics = topicThings(serializeWizardDraft(d));
    const settled = focusOnTopics(parseTopicFocus(PLAIN), topics).now;
    expect(focusForTopic(settled, topics, "Waste")).toEqual(["q1", "q2"]);
    expect(focusForTopic(settled, topics, "Quality")).toBeNull();
    const both = [...settled, { topic: "Quality", id: topics.find((t) => t.name === "Quality")!.id!, pillars: ["new"] }];
    expect(focusForTopic(parseTopicFocus(serializeTopicFocus(both)), topics, "Quality")).toEqual(["new"]);
  });
  it("says what was reworded since it was opened, and nothing of a word put back", () => {
    const d = open();
    const start = d.topics;
    week(d, 1, "Waste");
    expect(topicsReworded(start, d.topics).map((x) => [x.from, x.to])).toEqual([["Quality", "Waste"]]);
    week(d, 1, "Quality");
    expect(topicsReworded(start, d.topics)).toEqual([]);
  });
  it("a meeting whose topics were never reworded is stored as it always was", () => {
    const raw = weekly(["Safety", "Quality"]);
    expect(JSON.parse(serializeWizardDraft(parseWizardDraft(raw))).config).not.toHaveProperty("topics");
    expect(emptyDraft().topics).toEqual([]);
  });
  it("a rewording by an older build, which leaves the ids behind, is offered back and not guessed", () => {
    const d = open();
    week(d, 1, "Waste");
    const o = JSON.parse(serializeWizardDraft(d));
    o.config.weekTopics[1] = "Yield";
    const { lost } = focusOnTopics([{ topic: "Waste", id: "t:quality", pillars: ["q1"] }], topicThings(JSON.stringify(o)));
    expect(lost.map((f) => f.topic)).toEqual(["Waste"]);
  });
});
