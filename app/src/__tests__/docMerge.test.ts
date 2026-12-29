// Two people on one card (2026-12-29): what a window changed is laid over
// the document as it stands, piece by piece and field by field.
import { describe, expect, it } from "vitest";
import { alike, hasMark, mergeDocs, putBack, renamesIn, SWIM_LANE_H, withIds } from "../../../shared/schema/docMerge";
import mapEditor from "../../../controls/ProcessMap/editor.ts?raw";

const doc = (data: unknown, extra: object = {}) => JSON.stringify({ schema: "ltk/x@1", meta: { title: "", updated: "" }, data, ...extra });
const cause = (id: string, over: object = {}) => ({ id, text: id, status: "Hypothesis", votes: 0, isRoot: false, category: "", parentId: null, ...over });
const merge = (type: string, b: unknown, m: unknown, t: unknown) => {
  const r = mergeDocs(type, doc(b), doc(m), doc(t));
  return { ...r, data: JSON.parse(r.json).data };
};
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe("each person's work is kept", () => {
  const base = { problem: "P", causes: [cause("a"), cause("b")] };
  it("different causes, and different fields of one cause", () => {
    const mine = { ...base, causes: [cause("a", { text: "mine" }), cause("b")] };
    const theirs = { ...base, causes: [cause("a", { votes: 3 }), cause("b", { text: "theirs" })] };
    const r = merge("Fishbone", base, mine, theirs);
    expect(r.data.causes).toMatchObject([{ text: "mine", votes: 3 }, { text: "theirs" }]);
    expect(r.clashes).toEqual([]);
    expect(r.changesStore && r.changesMine).toBe(true);
  });
  it("both added something: both are there, the first saved first", () => {
    const r = merge("Fishbone", base, { ...base, causes: [...base.causes, cause("m")] }, { ...base, causes: [...base.causes, cause("t")] });
    expect(ids(r.data.causes)).toEqual(["a", "b", "t", "m"]);
  });
  it("a card left open for an hour puts back nothing of the hour before", () => {
    const later = { problem: "New", causes: [cause("a", { text: "worked on" }), cause("c"), cause("d")] };
    const r = merge("Fishbone", base, { ...base, causes: [cause("a"), cause("b"), cause("mine")] }, later);
    expect(r.data).toMatchObject({ problem: "New", causes: [{ text: "worked on" }, { id: "c" }, { id: "d" }, { id: "mine" }] });
  });
  it("nothing changed here writes nothing, and nothing changed there shows nothing new", () => {
    expect(merge("Fishbone", base, base, { ...base, problem: "X" })).toMatchObject({ changesStore: false, changesMine: true });
    expect(merge("Fishbone", base, { ...base, problem: "X" }, base)).toMatchObject({ changesStore: true, changesMine: false });
  });
  it("a save already made changes nothing the second time", () => {
    const mine = { ...base, problem: "X" };
    expect(merge("Fishbone", base, mine, mine)).toMatchObject({ changesStore: false, clashes: [] });
  });
});

describe("the same field", () => {
  const base = { problem: "P", causes: [cause("a")] };
  it("the later save stands and the other's words come back", () => {
    const r = merge("FaultTree", base, { ...base, causes: [cause("a", { text: "mine" })] }, { ...base, causes: [cause("a", { text: "theirs" })] });
    expect(r.data.causes[0].text).toBe("mine");
    expect(r.clashes).toEqual([{ path: ["causes", "#a"], keys: ["text"], mine: { text: "mine" }, theirs: { text: "theirs" } }]);
    expect(JSON.parse(putBack(r.json, r.clashes[0])).data.causes[0].text).toBe("theirs");
  });
  it("the same words typed by both are no clash", () => {
    const same = { ...base, problem: "both" };
    expect(merge("FaultTree", base, same, same).clashes).toEqual([]);
  });
  it("a place is one thing: never one's across with the other's down", () => {
    const at = (x: number, y: number) => ({ pins: [{ id: "p", x, y, note: "", severity: 2 }] });
    const r = merge("HeatmapCard", at(0, 0), at(0.5, 0), at(0, 0.9));
    expect(r.data.pins[0]).toMatchObject({ x: 0.5, y: 0 });
    expect(r.clashes[0].theirs).toMatchObject({ x: 0, y: 0.9 });
  });
  it("a state and its reason are one thing", () => {
    const r = merge("StatusTile", { stateIndex: 0, reason: "" }, { stateIndex: 0, reason: "late" }, { stateIndex: 2, reason: "" });
    expect(r.data).toEqual({ stateIndex: 0, reason: "late" });
    expect(r.clashes).toHaveLength(1);
  });
});

describe("a piece one deleted and another worked on is kept", () => {
  const base = { problem: "", causes: [cause("a"), cause("b", { parentId: "a" })] };
  it("an untouched one goes, whichever side deleted it", () => {
    const less = { ...base, causes: [cause("a")] };
    expect(ids(merge("FaultTree", base, less, base).data.causes)).toEqual(["a"]);
    expect(ids(merge("FaultTree", base, base, less).data.causes)).toEqual(["a"]);
  });
  it("a changed one stays, whichever side deleted it", () => {
    const less = { ...base, causes: [cause("a")] };
    const more = { ...base, causes: [cause("a"), cause("b", { parentId: "a", text: "new" })] };
    expect(ids(merge("FaultTree", base, less, more).data.causes)).toEqual(["a", "b"]);
    expect(ids(merge("FaultTree", base, more, less).data.causes)).toEqual(["a", "b"]);
  });
  it("a cause somebody added under it brings it back", () => {
    const gone = { problem: "", causes: [cause("b")] };
    const under = { ...base, causes: [...base.causes, cause("c", { parentId: "a" })] };
    const r = merge("FaultTree", base, gone, under);
    expect(ids(r.data.causes).sort()).toEqual(["a", "b", "c"]);
  });
  it("a shape a new line goes to comes back", () => {
    const n = (id: string) => ({ id, kind: "process", label: id, x: 0, y: 0 });
    const b = { mode: "simple", nodes: [n("1"), n("2")], edges: [], showTimeline: false, lanes: ["A"] };
    const r = merge("ProcessMap", b, { ...b, nodes: [n("1")] }, { ...b, edges: [{ id: "e", from: "1", to: "2", kind: "flow" }] });
    expect(ids(r.data.nodes)).toEqual(["1", "2"]);
    expect(ids(r.data.edges)).toEqual(["e"]);
  });
});

describe("the causes of the 5 Whys and the fault tree", () => {
  it("two next whys under one cause follow one another, or one would not be drawn", () => {
    const b = { problem: "", causes: [cause("a")] };
    const add = (id: string) => ({ ...b, causes: [cause("a"), cause(id, { parentId: "a" })] });
    const r = merge("FiveWhys", b, add("m"), add("t"));
    const parent = Object.fromEntries(r.data.causes.map((c: { id: string; parentId: string }) => [c.id, c.parentId]));
    expect(parent).toEqual({ a: null, t: "a", m: "t" });
    // the fault tree draws both under it
    expect(merge("FaultTree", b, add("m"), add("t")).data.causes.filter((c: { parentId: string }) => c.parentId === "a")).toHaveLength(2);
  });
  it("two causes each moved under the other are not lost in a ring", () => {
    const b = { problem: "", causes: [cause("a"), cause("b")] };
    const r = merge("FaultTree", b, { ...b, causes: [cause("a", { parentId: "b" }), cause("b")] }, { ...b, causes: [cause("a"), cause("b", { parentId: "a" })] });
    expect(r.data.causes.some((c: { parentId: string | null }) => c.parentId === null)).toBe(true);
  });
});

describe("a value one emptied and another changed", () => {
  it("is kept, whichever side emptied it", () => {
    const v = (n?: string) => ({ values: n === undefined ? {} : { a: n } });
    expect(merge("CanvasCard", v("1"), v(), v("2")).data.values).toEqual({ a: "2" });
    expect(merge("CanvasCard", v("1"), v("2"), v()).data.values).toEqual({ a: "2" });
    expect(merge("CanvasCard", v("1"), v(), v("1")).data.values).toEqual({});
  });
});

describe("order", () => {
  const list = (...xs: string[]) => ({ links: xs.map((id) => ({ id, title: id, url: `https://x/${id}`, note: "", group: "" })) });
  const order = (b: string[], m: string[], t: string[]) => ids(merge("LinksCard", list(...b), list(...m), list(...t)).data.links);
  it("the side that moved something decides", () => {
    expect(order(["a", "b", "c"], ["c", "a", "b"], ["a", "b", "c"])).toEqual(["c", "a", "b"]);
    expect(order(["a", "b", "c"], ["a", "b", "c"], ["b", "a", "c"])).toEqual(["b", "a", "c"]);
  });
  it("a new one keeps beside its neighbour", () => {
    expect(order(["a", "b"], ["a", "m", "b"], ["b", "a"])).toEqual(["b", "a", "m"]);
    expect(order(["a", "b"], ["a", "m", "b"], ["a", "b", "t"])).toEqual(["a", "m", "b", "t"]);
    expect(order([], ["m"], ["t"])).toEqual(["t", "m"]);
  });
});

describe("what is told by its name", () => {
  const raci = (roles: string[], assign: object, tasks = ["t1", "t2"]) => ({ roles, tasks: tasks.map((id) => ({ id, label: id })), assign });
  it("a role renamed by one takes the letter another gave it", () => {
    const r = merge("Raci", raci(["Lead", "QA"], { t1: { QA: "R" } }), raci(["Lead", "Quality"], { t1: { Quality: "R" } }), raci(["Lead", "QA"], { t1: { QA: "A" }, t2: { QA: "C" } }));
    expect(r.data).toMatchObject({ roles: ["Lead", "Quality"], assign: { t1: { Quality: "A" }, t2: { Quality: "C" } } });
    expect(r.data.assign.t1).toEqual({ Quality: "A" });
  });
  it("and the other way round; both renaming it: the later name", () => {
    const b = raci(["QA"], { t1: { QA: "R" } });
    expect(merge("Raci", b, raci(["QA"], { t1: { QA: "A" } }), raci(["Checks"], { t1: { Checks: "R" } })).data).toMatchObject({ roles: ["Checks"], assign: { t1: { Checks: "A" } } });
    expect(merge("Raci", b, raci(["Mine"], { t1: { Mine: "R" } }), raci(["Theirs"], { t1: { Theirs: "R" } })).data).toMatchObject({ roles: ["Mine"], assign: { t1: { Mine: "R" } } });
  });
  it("a letter cleared stays cleared; one given on a deleted task keeps the task", () => {
    const b = raci(["Lead"], { t1: { Lead: "R" } });
    expect(merge("Raci", b, raci(["Lead"], {}), b).data.assign).toEqual({});
    const r = merge("Raci", b, raci(["Lead"], {}, ["t2"]), raci(["Lead"], { t1: { Lead: "A" } }));
    expect(ids(r.data.tasks).sort()).toEqual(["t1", "t2"]);
  });
  it("a bone renamed takes its causes with it", () => {
    const f = (cat: string, causes: object[]) => ({ problem: "", categories: ["People", cat], causes });
    const r = merge("Fishbone", f("Plant", [cause("a", { category: "Plant" })]), f("Machine", [cause("a", { category: "Machine" })]), f("Plant", [cause("a", { category: "Plant" }), cause("b", { category: "Plant" })]));
    expect(r.data.categories).toEqual(["People", "Machine"]);
    expect(r.data.causes.map((c: { category: string }) => c.category)).toEqual(["Machine", "Machine"]);
  });
  it("a level given to a deleted skill keeps the skill", () => {
    const s = (skills: string[], levels: object) => ({ categories: [{ id: "c", name: "C", skills: skills.map((id) => ({ id, name: id, target: 0 })) }], levels });
    const r = merge("SkillsMatrix", s(["s1", "s2"], {}), s(["s1"], {}), s(["s1", "s2"], { s2: { ann: 3 } }));
    expect(ids(r.data.categories[0].skills)).toEqual(["s1", "s2"]);
  });
  it("finds a renamed name, not a list that changed", () => {
    expect([...renamesIn(["a", "b"], ["a", "c"])]).toEqual([["b", "c"]]);
    expect(renamesIn(["a", "b"], ["b", "a"]).size).toBe(0);
    expect(renamesIn(["a"], ["a", "b"]).size).toBe(0);
  });
});

describe("the capture card's fixed rows and the canvas's fields", () => {
  it("a fixed row made on two devices is one row", () => {
    const row = (id: string, cells: object) => ({ rows: [{ id, rowKey: "r1", cells }] });
    const r = merge("CaptureCard", { rows: [] }, row("mine", { a: "1" }), row("theirs", { b: "2" }));
    expect(r.data.rows).toEqual([{ id: "theirs", rowKey: "r1", cells: { a: "1", b: "2" } }]);
    expect(r.clashes).toEqual([]);
  });
  const c = (values: object) => ({ values });
  it("two fields, and two ticks on one check list", () => {
    const list = (a: boolean, b: boolean) => [{ text: "one", done: a }, { text: "two", done: b }];
    const r = merge("CanvasCard", c({ t: "", l: list(false, false) }), c({ t: "mine", l: list(true, false) }), c({ t: "", n: 4, l: list(false, true) }));
    expect(r.data.values).toEqual({ t: "mine", n: 4, l: list(true, true) });
  });
  it("a line reworded by one and ticked by another", () => {
    const r = merge("CanvasCard", c({ l: [{ text: "one", done: false }] }), c({ l: [{ text: "One!", done: false }] }), c({ l: [{ text: "one", done: true }] }));
    expect(r.data.values.l).toEqual([{ text: "One!", done: true }]);
  });
  it("people added by both are both there; a range of dates is one value", () => {
    const p = (...xs: string[]) => xs.map((id) => ({ id, name: id }));
    expect(merge("CanvasCard", c({ p: p("a") }), c({ p: p("a", "m") }), c({ p: p("a", "t") })).data.values.p).toEqual(p("a", "t", "m"));
    const d = (start: string, end: string) => c({ d: { start, end } });
    const r = merge("CanvasCard", d("1", "2"), d("5", "6"), d("1", "3"));
    expect(r.data.values.d).toEqual({ start: "5", end: "6" });
    expect(r.clashes[0]).toMatchObject({ path: ["values"], keys: ["d"] });
  });
});

describe("the lanes of a process map", () => {
  const n = (id: string, lane: number, y = lane * SWIM_LANE_H + 40) => ({ id, kind: "process", label: id, x: 0, y, lane });
  const map = (lanes: string[], nodes: object[]) => ({ mode: "swimlane", nodes, edges: [], showTimeline: false, lanes });
  it("the height is the editor's own", () => {
    expect(mapEditor).toContain(`SWIM_LANE_H = ${SWIM_LANE_H}`);
  });
  it("a lane taken away moves the shape somebody else added below it", () => {
    const b = map(["A", "B", "C"], [n("1", 2)]);
    const mine = map(["A", "C"], [n("1", 1)]);
    const theirs = map(["A", "B", "C"], [n("1", 2), n("2", 2)]);
    for (const [x, y] of [[mine, theirs], [theirs, mine]]) {
      const r = merge("ProcessMap", b, x, y);
      expect(r.data.lanes).toEqual(["A", "C"]);
      expect(r.data.nodes.map((k: { lane: number; y: number }) => [k.lane, k.y])).toEqual([[1, SWIM_LANE_H + 40], [1, SWIM_LANE_H + 40]]);
      expect(r.clashes).toEqual([]);
    }
  });
  it("a lane somebody has put a shape in stays", () => {
    const b = map(["A", "B", "C"], [n("1", 2)]);
    const r = merge("ProcessMap", b, map(["A", "C"], [n("1", 1)]), map(["A", "B", "C"], [n("1", 2), n("2", 1)]));
    expect(r.data.lanes).toEqual(["A", "B", "C"]);
    expect(r.data.nodes.map((k: { lane: number }) => k.lane)).toEqual([2, 1]);
  });
  it("one renamed, one added", () => {
    const b = map(["A", "B"], []);
    expect(merge("ProcessMap", b, map(["A", "Bee"], []), map(["A", "B", "Lane 3"], [])).data.lanes).toEqual(["A", "Bee", "Lane 3"]);
  });
});

describe("the document", () => {
  it("a piece without an id is given the same one on every device", () => {
    const old = JSON.stringify({ schema: "x", data: { causes: [{ text: "a" }, { text: "b", id: "causes-1" }], values: { t: [{ cells: {} }] } } });
    const got = JSON.parse(withIds(old)).data;
    expect(got.causes.map((c: { id: string }) => c.id)).toEqual(["causes-1x", "causes-1"]);
    expect(got.values.t[0].id).toBe("t-1");
    expect(withIds(old)).toBe(withIds(old));
    const fine = doc({ causes: [cause("a")] });
    expect(withIds(fine)).toBe(fine);
    expect(withIds("")).toBe("");
    expect(withIds("not json")).toBe("not json");
  });
  it("each save leaves its mark, and the marks do not grow for ever", () => {
    let stored = doc({ problem: "0", causes: [] });
    for (let i = 1; i <= 40; i++) stored = mergeDocs("FaultTree", stored, doc({ problem: String(i), causes: [] }), stored, `s${i}`).json;
    expect(hasMark(stored, "s40")).toBe(true);
    expect(hasMark(stored, "s1")).toBe(false);
    expect(JSON.parse(stored).saves).toHaveLength(30);
  });
  it("an empty record takes mine; what is no card's document is left as given", () => {
    expect(JSON.parse(mergeDocs("X", "", doc({ a: 1 }), "", "m").json).data).toEqual({ a: 1 });
    expect(mergeDocs("X", "", "plain", "other").json).toBe("plain");
  });
  it("an absent key and an undefined one are alike", () => {
    expect(alike({ a: 1, b: undefined }, { a: 1 })).toBe(true);
    expect(alike([1], [1, 2])).toBe(false);
  });
});
