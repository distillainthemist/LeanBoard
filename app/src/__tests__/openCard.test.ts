// Two windows with one card open (2026-12-29): the real save, over a
// record that both of them write.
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
import { asWritten, KNOWN_FORMS } from "../cardDocs";
import { openCard, OpenCardOptions } from "../store/openCard";
import { cardRowById, createInstanceRow, instanceRow, storedDocument } from "../store/cards";
import { openStored } from "../store/openCard";
import { writeBackRow } from "../store/rollup";
import registry from "../cardRegistry.ts?raw";
const sources = import.meta.glob("../**/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

const cause = (id: string, over: object = {}) => ({ id, text: id, status: "Hypothesis", votes: 0, isRoot: false, category: "", parentId: null, ...over });
const tree = (problem: string, ...causes: object[]) => JSON.stringify({ schema: "ltk/faulttree@1", meta: { title: "", updated: "" }, data: { problem, causes } });
const data = (raw: string) => JSON.parse(raw).data;

/** A record, and windows open on it; `hold` keeps a window's write back. */
function record(start: string) {
  const row = { json: start, svg: "", reads: 0, writes: 0 };
  const open = (more: Partial<OpenCardOptions> = {}) =>
    openCard({
      cardType: "FaultTree",
      settings: {},
      outputJson: row.json,
      tileSvg: row.svg,
      read: async () => (row.reads++, row.json),
      write: async (json, svg) => {
        row.writes++;
        if (json !== null) row.json = json;
        if (svg !== null) row.svg = svg;
      },
      ...more,
    });
  return { row, open };
}
const save = (outputJson: string, tileSvg: string | null = "") => ({ outputJson, tileSvg });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("two windows on one card", () => {
  it("both keep their work, save after save", async () => {
    const { row, open } = record(tree("P", cause("a")));
    const [ann, bo] = [open(), open()];
    await ann.put(save(tree("P", cause("a"), cause("ann"))));
    await bo.put(save(tree("P", cause("a", { text: "bo" }))));
    // Ann still shows the card without Bo's words: her next save leaves them
    await ann.put(save(tree("Ann's", cause("a"), cause("ann"))));
    expect(data(row.json)).toMatchObject({ problem: "Ann's", causes: [{ id: "a", text: "bo" }, { id: "ann" }] });
  });
  it("a field Ann saved long ago does not undo Bo's later change of it", async () => {
    const { row, open } = record(tree("P"));
    const [ann, bo] = [open(), open()];
    await ann.put(save(tree("Ann's")));
    const bo2 = open();
    await bo2.put(save(tree("Bo's")));
    await ann.put(save(tree("Ann's", cause("new"))));
    expect(data(row.json)).toMatchObject({ problem: "Bo's", causes: [{ id: "new" }] });
    void bo;
  });
  it("the same field: the later save stands and is told the other's words", async () => {
    const { row, open } = record(tree("P"));
    const onClash = vi.fn();
    const [ann, bo] = [open(), open({ onClash })];
    await ann.put(save(tree("Ann's")));
    await bo.put(save(tree("Bo's")));
    expect(data(row.json).problem).toBe("Bo's");
    expect(onClash.mock.calls[0][0]).toMatchObject([{ keys: ["problem"], theirs: { problem: "Ann's" } }]);
  });
  it("two saves crossing in one instant: the one written over is laid in again", async () => {
    const { row, open } = record(tree("P"));
    // both read before either writes
    let free: () => void = () => undefined;
    const gate = new Promise<void>((r) => (free = r));
    let first = true;
    const again = vi.fn((s: Promise<void>) => void s);
    const ann = open({ again });
    const bo = open({
      read: async () => {
        const seen = row.json;
        if (first) {
          first = false;
          await gate;
        }
        return seen;
      },
    });
    const bos = bo.put(save(tree("P", cause("bo"))));
    await ann.put(save(tree("P", cause("ann"))));
    free();
    await bos;
    expect(data(row.json).causes.map((c: { id: string }) => c.id)).toEqual(["bo"]); // Ann's went
    await vi.advanceTimersByTimeAsync(2000);
    expect(again).toHaveBeenCalledTimes(1);
    expect(data(row.json).causes.map((c: { id: string }) => c.id)).toEqual(["bo", "ann"]);
    const { reads } = row;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(row.reads).toBeLessThanOrEqual(reads + 1); // seen, and nothing more is asked
  });
  it("work typed while the loss is being found is not put back to what it was", async () => {
    const { row, open } = record(tree("P"));
    const ann = open();
    await ann.put(save(tree("P", cause("one"))));
    row.json = tree("P"); // written over by something that does not merge
    await vi.advanceTimersByTimeAsync(1499);
    const looked = vi.advanceTimersByTimeAsync(2);
    const next = ann.put(save(tree("Q", cause("one"), cause("two"))));
    await Promise.all([looked, next]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(data(row.json)).toMatchObject({ problem: "Q", causes: [{ id: "one" }, { id: "two" }] });
  });
  it("a save made before the look finds the loss by itself", async () => {
    const { row, open } = record(tree("P"));
    const ann = open();
    await ann.put(save(tree("P", cause("one"))));
    row.json = tree("P");
    await ann.put(save(tree("P", cause("one"), cause("two"))));
    expect(data(row.json).causes.map((c: { id: string }) => c.id)).toEqual(["one", "two"]);
  });
  it("something that writes over every save is not fought for ever", async () => {
    const { row, open } = record(tree("P"));
    const ann = open({
      write: async () => {
        row.writes++; // taken, and lost each time
      },
    });
    await ann.put(save(tree("Ann's")));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(row.writes).toBe(6);
  });
});

describe("a save that is refused", () => {
  it("is made later against the same base, with nothing lost", async () => {
    const { row, open } = record(tree("P"));
    let down = true;
    const ann = open({
      write: async (json) => {
        if (down) throw new Error("down");
        row.json = json!;
      },
    });
    await expect(ann.put(save(tree("P", cause("a"))))).rejects.toThrow("down");
    row.json = tree("Bo's");
    down = false;
    await ann.retry();
    expect(data(row.json)).toMatchObject({ problem: "Bo's", causes: [{ id: "a" }] });
  });
  it("says so when the record has gone", async () => {
    const { open } = record(tree("P"));
    await expect(open({ read: async () => null }).put(save(tree("Q")))).rejects.toThrow("no longer exists");
  });
});

describe("the picture", () => {
  it("is written when it differs, alone when the document does not", async () => {
    const { row, open } = record(tree("P"));
    const write = vi.fn(async () => undefined);
    const ann = open({ write });
    await ann.put(save(tree("P"), "<svg/>"));
    expect(write).toHaveBeenLastCalledWith(null, "<svg/>");
    await ann.put(save(tree("P"), "<svg/>"));
    expect(write).toHaveBeenCalledTimes(1);
    await ann.put(save(tree("Q"), null));
    expect(write).toHaveBeenLastCalledWith(expect.any(String), null);
    void row;
  });
});

describe("a card's document as the card writes it", () => {
  it("what a card fills in by itself is not taken for somebody's work", async () => {
    // both open an empty RACI; Ann takes a starting task away, Bo sets a letter
    const { row } = record("");
    const open = () => openCard({ cardType: "Raci", settings: {}, outputJson: row.json, tileSvg: "", read: async () => row.json, write: async (j) => void (row.json = j ?? row.json) });
    const [ann, bo] = [open(), open()];
    const start = JSON.parse(asWritten("Raci", {}, ""));
    await ann.put(save(JSON.stringify({ ...start, data: { ...start.data, tasks: start.data.tasks.slice(1) } })));
    await bo.put(save(JSON.stringify({ ...start, data: { ...start.data, assign: { t2: { Lead: "R" } } } })));
    expect(data(row.json).tasks.map((t: { id: string }) => t.id)).toEqual(["t2", "t3"]);
    expect(data(row.json).assign).toEqual({ t2: { Lead: "R" } });
  });
  it("is the same twice over, for every card, and keeps the marks", () => {
    for (const type of KNOWN_FORMS) {
      const once = asWritten(type, {}, "");
      expect(asWritten(type, {}, once), type).toBe(once);
      const marked = JSON.stringify({ ...JSON.parse(once), saves: ["s1"] });
      expect(JSON.parse(asWritten(type, {}, marked)).saves, type).toEqual(["s1"]);
    }
  });
  it("is known for every card kept in one record", () => {
    // a mounter that saves the whole of what it reads (`serializeX(env)`)
    const parts = registry.split(/\n {2}(\w+): \(opts\) => \{/);
    const whole = parts.flatMap((name, k) => (k % 2 === 1 && /s\.save\(\s*serialize\w+\(env2?\)\s*\)/.test(parts[k + 1]) ? [name] : []));
    expect(whole.length).toBeGreaterThan(10);
    // the embed card's notes are a plain map of headings: nothing is filled in
    expect(whole.filter((n) => !KNOWN_FORMS.includes(n) && n !== "EmbedCard")).toEqual([]);
  });
});

describe("over the store itself", () => {
  const GUID = "11111111-1111-1111-1111-111111111111";
  it("two people, one record; the marks stay in the store", async () => {
    vi.useRealTimers();
    await createInstanceRow(GUID, "b", "c1", "FaultTree", tree("P", cause("a")), "");
    const read = async () => (await instanceRow(GUID, "c1"))!;
    const [ann, bo] = [openStored(await read(), "FaultTree", {}), openStored(await read(), "FaultTree", {})];
    await Promise.all([ann.put(save(tree("P", cause("a"), cause("ann")))), bo.put(save(tree("Bo's", cause("a"))))]);
    await new Promise((r) => setTimeout(r, 1800));
    const row = await read();
    expect(data(row.outputJson)).toMatchObject({ problem: "Bo's", causes: [{ id: "a" }, { id: "ann" }] });
    expect(row.outputJson).not.toContain('"saves"');
    expect(await storedDocument(row.id)).toContain('"saves"');
  });
  it("a roll-up's change and an open card's are both kept", async () => {
    vi.useRealTimers();
    const doc = (a: string, b: string) => JSON.stringify({ schema: "ltk/capture@1", meta: { title: "", updated: "" }, data: { rows: [{ id: "1", rowKey: "", cells: { a, b } }] } });
    await createInstanceRow(GUID, "b", "c2", "CaptureCard", doc("x", "y"), "<svg/>");
    const row = (await instanceRow(GUID, "c2"))!;
    const open = openStored(row, "CaptureCard", {});
    expect(await writeBackRow(row.id, "1", (r) => void (r.cells.a = "roll-up"))).toBe("ok");
    await open.put({ outputJson: doc("x", "card"), tileSvg: null });
    const now = (await cardRowById(row.id))!;
    expect(data(now.outputJson).rows[0].cells).toEqual({ a: "roll-up", b: "card" });
    expect(now.tileSvg).toBe("<svg/>");
  });
  it("nothing else writes a card's document", () => {
    const writers = Object.entries(sources).filter(([f, t]) => f.startsWith("../") && !/generated|__tests__/.test(f) && /ben_outputjson\s*:/.test(t));
    expect(writers.map(([f]) => f)).toEqual(["../store/cards.ts"]);
    const callers = Object.entries(sources).filter(([f, t]) => f.startsWith("../") && !/generated|__tests__/.test(f) && /\bsaveCard\(/.test(t));
    expect(callers.map(([f]) => f).sort()).toEqual(["../store/cards.ts", "../store/openCard.ts"]);
  });
});
