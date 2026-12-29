// Two people on one card: what the other changed comes onto the screen,
// and never over something of this person's (2026-12-29).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= Object.assign(new EventTarget(), { location: { hash: "", href: "http://x/" } });
  g.CustomEvent ??= class extends Event {};
  g.localStorage ??= { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  g.sessionStorage ??= g.localStorage;
});
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "u1", name: "One" }) }));
const busy = vi.hoisted(() => ({ now: false }));
vi.mock("../keepFresh", async () => ({
  personIsBusy: () => busy.now,
  keepScroll: (_: unknown, paint: () => void) => paint(),
  watchPresses: () => undefined,
  sameData: (await import("../store/marks")).sameData,
}));
import type { LtkAction } from "../../../shared/schema/actions";
import { clashSentence, sideWords, worthTelling } from "../live/clashWords";
import { takeIn } from "../live/takeIn";
import { putBackOn } from "../improvement/initiativeMerge";
import type { Initiative } from "../improvement/initiativeModel";
import { saver } from "../saver";
import { openCard } from "../store/openCard";
import registry from "../cardRegistry.ts?raw";

const cause = (id: string, text = id) => ({ id, text, status: "Hypothesis", votes: 0, isRoot: false, category: "", parentId: null });
const tree = (problem: string, ...causes: object[]) => JSON.stringify({ schema: "ltk/faulttree@1", meta: { title: "", updated: "" }, data: { problem, causes } });
const data = (raw: string) => JSON.parse(raw).data;
const act = (id: string, over: object = {}) => ({ id, ...over }) as unknown as LtkAction;

/** One record, and windows on it wired as the open card wires them. */
function record(start: string) {
  const row = { json: start, svg: "", writes: 0, actions: [act("a1")] };
  const open = () => {
    let shown = row.json;
    const paints: string[] = [];
    let edits = 0;
    let unsaved = false;
    const list: LtkAction[] = [...row.actions];
    const clashes: unknown[] = [];
    const card = openCard({
      cardType: "FaultTree",
      settings: {},
      outputJson: row.json,
      tileSvg: row.svg,
      read: async () => row.json,
      write: async (json, svg) => {
        row.writes++;
        if (json !== null) row.json = json;
        if (svg !== null) row.svg = svg;
      },
      onClash: (c) => clashes.push(...c),
    });
    const s = saver({ onSave: (outputJson, tileSvg) => void card.put({ outputJson, tileSvg }).catch(() => undefined) });
    const draw = () => void setTimeout(() => s.onSnapshot(`<svg>${JSON.stringify(data(shown))}</svg>`), 400);
    const take = takeIn({
      host: {} as HTMLElement,
      card,
      screen: () => ({
        waiting: s.waiting,
        show: (json, _actions, owed) => {
          s.taken(owed ? json : null);
          shown = json;
          paints.push(json);
          draw();
        },
      }),
      actions: { list, read: async () => [...row.actions], edits: () => edits, unsaved: () => unsaved },
    });
    return {
      card,
      take,
      list,
      clashes,
      paints,
      shown: () => data(shown),
      edit: (change: (d: { problem: string; causes: object[] }) => void) => {
        const doc = JSON.parse(shown);
        change(doc.data);
        shown = JSON.stringify(doc);
        s.save(shown);
        draw();
      },
      editAction: () => (edits++, (unsaved = true)),
    };
  };
  return { row, open };
}
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
beforeEach(() => {
  vi.useFakeTimers();
  busy.now = false;
});
afterEach(() => void vi.useRealTimers());

describe("what the other changed", () => {
  it("comes onto the screen, and nothing is written for it", async () => {
    const { row, open } = record(tree("P", cause("a")));
    const [ann, bo] = [open(), open()];
    bo.edit((d) => d.causes.push(cause("bo")));
    await pass(3_000);
    const { writes } = row;
    expect(await ann.take.look()).toBe(true);
    expect(ann.shown().causes.map((c: { id: string }) => c.id)).toEqual(["a", "bo"]);
    await pass(5_000);
    expect(row.writes).toBe(writes); // no save answers a save
    expect(await ann.take.look()).toBe(false);
    expect(ann.paints).toHaveLength(1);
  });
  it("waits while the person is in the middle of something", async () => {
    const { open } = record(tree("P"));
    const [ann, bo] = [open(), open()];
    bo.edit((d) => (d.problem = "Bo's"));
    await pass(3_000);
    busy.now = true;
    expect(await ann.take.look()).toBe(true);
    expect(ann.shown().problem).toBe("P");
    busy.now = false;
    ann.take.settle();
    expect(ann.shown().problem).toBe("Bo's");
  });
  it("never takes away an edit still on its way out", async () => {
    const { row, open } = record(tree("P", cause("a")));
    const [ann, bo] = [open(), open()];
    bo.edit((d) => (d.problem = "Bo's"));
    await pass(3_000);
    ann.edit((d) => d.causes.push(cause("ann")));
    await ann.take.look();
    expect(ann.shown().causes).toHaveLength(2);
    await pass(5_000);
    ann.take.settle();
    expect(ann.shown()).toMatchObject({ problem: "Bo's", causes: [{ id: "a" }, { id: "ann" }] });
    expect(data(row.json)).toMatchObject({ problem: "Bo's", causes: [{ id: "a" }, { id: "ann" }] });
  });
  it("a card read before this window's save is not shown after it", async () => {
    const { open } = record(tree("P"));
    const [ann, bo] = [open(), open()];
    bo.edit((d) => (d.problem = "Bo's"));
    await pass(3_000);
    busy.now = true;
    await ann.take.look(); // read, and waiting
    ann.edit((d) => d.causes.push(cause("ann")));
    await pass(450); // saved, not yet seen
    busy.now = false;
    ann.take.settle();
    expect(ann.shown().causes).toHaveLength(1);
    await pass(3_000);
    ann.take.settle();
    expect(ann.shown()).toMatchObject({ problem: "Bo's", causes: [{ id: "ann" }] });
  });
  it("a piece the other took away goes, and does not come back with the next save", async () => {
    const { row, open } = record(tree("P", cause("a"), cause("b")));
    const [ann, bo] = [open(), open()];
    bo.edit((d) => d.causes.shift());
    await pass(3_000);
    await ann.take.look();
    ann.edit((d) => (d.problem = "Ann's"));
    await pass(3_000);
    expect(data(row.json)).toMatchObject({ problem: "Ann's", causes: [{ id: "b" }] });
  });
});

describe("the picture", () => {
  it("of two people's work is drawn from both, and saved once", async () => {
    const { row, open } = record(tree("P", cause("a")));
    const [ann, bo] = [open(), open()];
    bo.edit((d) => d.causes.push(cause("bo")));
    await pass(3_000);
    ann.edit((d) => (d.problem = "Ann's")); // her screen has not seen Bo's
    await pass(3_000);
    expect(row.svg).not.toContain("Ann's"); // hers would leave Bo's out
    ann.take.settle();
    await pass(3_000);
    expect(row.svg).toContain('"bo"');
    expect(row.svg).toContain("Ann's");
    const { writes } = row;
    await pass(10_000);
    expect(row.writes).toBe(writes);
  });
});

describe("two people typing at once", () => {
  it("both screens and the record end the same, with everything in", async () => {
    const { row, open } = record(tree("P"));
    const [ann, bo] = [open(), open()];
    for (let i = 0; i < 12; i++) {
      ann.edit((d) => d.causes.push(cause(`ann${i}`)));
      await pass(170);
      bo.edit((d) => d.causes.push(cause(`bo${i}`)));
      await pass(i % 4 === 3 ? 2_600 : 190);
      await Promise.all([ann.take.look(), bo.take.look()]);
    }
    for (let i = 0; i < 4; i++) {
      await pass(3_000);
      await Promise.all([ann.take.look(), bo.take.look()]);
    }
    expect(data(row.json).causes).toHaveLength(24);
    expect(ann.shown()).toEqual(data(row.json));
    expect(bo.shown()).toEqual(data(row.json));
  });
});

describe("the same thing changed by both", () => {
  it("the other's words are told, and put back when asked", async () => {
    const { row, open } = record(tree("P"));
    const [ann, bo] = [open(), open()];
    ann.edit((d) => (d.problem = "Ann's"));
    await pass(3_000);
    bo.edit((d) => (d.problem = "Bo's"));
    await pass(3_000);
    const [c] = bo.clashes as Parameters<typeof clashSentence>[0][];
    expect(clashSentence(c, "Ann")).toBe("You and Ann both changed the same thing. Yours is kept: “Bo's”. Theirs was “Ann's”.");
    void bo.card.put({ outputJson: bo.card.withTheirs(c), tileSvg: null });
    await pass(3_000);
    expect(data(row.json).problem).toBe("Ann's");
  });
  it("reads as words, whatever was changed", () => {
    const c = (keys: string[], mine: object, theirs: object) => ({ path: [], keys, mine, theirs }) as never;
    expect(worthTelling(c(["x", "y"], {}, {}))).toBe(false);
    expect(sideWords(c(["whoId", "who"], { whoId: "u1", who: "Ann" }, {}), "mine")).toBe("Ann");
    expect(sideWords(c(["stateIndex", "reason"], { stateIndex: 2, reason: "" }, {}), "mine")).toBe("");
    expect(sideWords(c(["f"], { f: "<p>One&nbsp;<b>two</b></p>" }, {}), "mine")).toBe("One two");
    expect(sideWords(c(["owner"], { owner: '[{"whoId":"u","who":"Bo Hall"}]' }, {}), "mine")).toBe("Bo Hall");
    expect(clashSentence(c(["f"], { f: "a" }, { f: "" }), "Bo")).toContain("They had emptied it");
  });
  it("an initiative's value goes back where it was", () => {
    const i = { title: "Mine", roles: { owner: [{ whoId: "a", who: "A" }] }, fieldValues: { k: "mine" }, metrics: [{ key: "m", target: 1 }] } as unknown as Initiative;
    const back = (path: string[], theirs: Record<string, unknown>) => putBackOn(i, { path, keys: Object.keys(theirs), mine: {}, theirs });
    back([], { title: "Theirs" });
    back(["roles"], { owner: '[{"whoId":"b","who":"B"}]' });
    back(["fieldValues"], { k: "theirs" });
    back(["metrics", "#m"], { target: 2 });
    expect(back(["metrics", "#gone"], { target: 2 })).toBe(false);
    expect(i).toMatchObject({ title: "Theirs", roles: { owner: [{ whoId: "b", who: "B" }] }, fieldValues: { k: "theirs" }, metrics: [{ target: 2 }] });
  });
});

describe("the card's actions", () => {
  it("come in, in the one list every part of the card shares", async () => {
    const { row, open } = record(tree("P"));
    const ann = open();
    row.actions = [act("a1", { status: "done" }), act("a2")];
    expect(await ann.take.look()).toBe(true);
    expect(ann.list.map((a) => a.id)).toEqual(["a1", "a2"]);
    expect(ann.paints).toHaveLength(1);
  });
  it("not over one being changed here", async () => {
    const { row, open } = record(tree("P"));
    const ann = open();
    row.actions = [act("a1", { status: "done" })];
    ann.editAction();
    expect(await ann.take.look()).toBe(false);
    expect(ann.list[0].status).toBeUndefined();
  });
});

describe("every card kept in one record", () => {
  it("takes in what others change", () => {
    const cards = registry.split(/\n  (?=[A-Z]\w+: )/).slice(1);
    const saves = cards.filter((c) => /\bs\.save\(/.test(c));
    expect(saves.length).toBeGreaterThan(12);
    // SQDPC, winning conditions, the trend and the Pareto keep their readings in the series
    const without = saves.filter((c) => !c.includes("takesIn(")).map((c) => c.slice(0, c.indexOf(":")));
    // and a roll-up only shows other cards
    expect(without).toEqual(["SqdpcCard", "ConditionsCard", "KpiTrendCard", "ParetoCard", "CanvasRollup", "CaptureRollup"]);
  });
});
