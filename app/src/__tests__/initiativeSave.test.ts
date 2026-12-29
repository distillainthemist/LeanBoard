// Two people on one initiative (2026-12-29): the real store over the
// harness's Dataverse, each window with a copy of its own.
import { afterEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= Object.assign(new EventTarget(), { location: { hash: "", href: "http://x/" } });
  g.CustomEvent ??= class extends Event {
    detail: unknown;
    constructor(t: string, o?: { detail?: unknown }) {
      super(t);
      this.detail = o?.detail;
    }
  };
  g.localStorage ??= { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  g.sessionStorage ??= g.localStorage;
});
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "u1", name: "One" }) }));
import { dump } from "../../harness/dataverseStub";
import type { Initiative } from "../improvement/initiativeModel";
import { initiativeCopy, levelInitiative, mergeInitiative } from "../improvement/initiativeMerge";
import { Ben_ltkinitiativesService } from "../generated/services/Ben_ltkinitiativesService";
import { bumpChange } from "../store/changes";
import { freshenInitiative, INITIATIVE_CLASH_EVENT, listInitiatives, saveInitiative } from "../store/initiatives";

const person = (id: string) => ({ whoId: id, who: id });
const metric = (key: string, over: object = {}) => ({ key, name: key, unit: "", target: 1, goodDirection: "up", tracking: "value", ...over });
const make = (over: Partial<Initiative> = {}): Initiative =>
  ({
    id: "i1", title: "T", templateId: "", method: "", description: "", singleAction: false, org: { company: "C", site: "S", department: "", area: "" },
    stageId: "plan", status: "active", confidential: false, flag: "", flagNote: "", endorsement: false, period: "", toPeriod: "", boardId: "b",
    snapshot: { stages: [], completeGate: { approverRoles: [] }, roleLabels: {}, metrics: [] },
    roles: { owner: [person("a")], team: [person("a"), person("b")] }, priorities: [{ priorityId: "p1", primary: true }], fieldValues: { goal: "g" },
    metrics: [metric("m1"), metric("m2")], gate: null, stageTargets: {}, alsoOrgs: [], processNodeId: "", ...over,
  }) as unknown as Initiative;
const changed = (i: Initiative, f: (x: Initiative) => void): Initiative => {
  const c = initiativeCopy(i);
  f(c);
  return c;
};
const merge = (m: (x: Initiative) => void, t: (x: Initiative) => void, base = make()) => mergeInitiative(base, changed(base, m), changed(base, t));

describe("what each changed is kept", () => {
  it("fields, a person of a role, a metric, a link", () => {
    const { merged, clashes } = merge(
      (x) => {
        x.fieldValues.goal = "mine";
        x.roles.team.push(person("m"));
        x.metrics[0].target = 5;
        x.priorities.push({ priorityId: "p2", primary: false });
      },
      (x) => {
        x.fieldValues.scope = "theirs";
        x.roles.team = [person("a"), person("t")];
        x.metrics[0].name = "New";
        x.metrics.push(metric("m3") as never);
        x.description = "D";
      }
    );
    expect(merged.fieldValues).toEqual({ goal: "mine", scope: "theirs" });
    expect(merged.roles.team).toEqual([person("a"), person("t"), person("m")]);
    expect(merged.metrics.map((m) => [m.key, m.name, m.target])).toEqual([["m1", "New", 5], ["m2", "m2", 1], ["m3", "m3", 1]]);
    expect(merged.metrics[0]).not.toHaveProperty("id");
    expect(merged.priorities.map((l) => l.priorityId)).toEqual(["p1", "p2"]);
    expect(merged.description).toBe("D");
    expect(clashes).toEqual([]);
  });
  it("one owner, and one primary, always", () => {
    const { merged, clashes } = merge((x) => (x.roles.owner = [person("m")]), (x) => (x.roles.owner = [person("t")]));
    expect(merged.roles.owner).toEqual([person("m")]);
    expect(clashes).toHaveLength(1);
    const two = make({ priorities: ["p1", "p2", "p3"].map((priorityId, n) => ({ priorityId, primary: n === 0 })) });
    const pick = (id: string) => (x: Initiative) => void x.priorities.forEach((l) => (l.primary = l.priorityId === id));
    expect(merge(pick("p2"), pick("p3"), two).merged.priorities.filter((l) => l.primary).map((l) => l.priorityId)).toEqual(["p2"]);
    expect(merge(() => undefined, pick("p3"), two).merged.priorities.filter((l) => l.primary).map((l) => l.priorityId)).toEqual(["p3"]);
  });
  it("two approvals at one gate; and none left behind at a gate that was passed", () => {
    const gate = { from: "plan", to: "do", requestedById: "", requestedByName: "", requestedAt: "", decisions: {}, approverRoles: ["x", "y"] };
    const yes = (role: string) => (x: Initiative) => void (x.gate!.decisions[role] = { by: role, byName: role, at: "", approved: true, comment: "" });
    const base = make({ gate });
    expect(Object.keys(merge(yes("x"), yes("y"), base).merged.gate!.decisions).sort()).toEqual(["x", "y"]);
    const pass = (x: Initiative) => {
      x.stageId = "do";
      x.gate = null;
    };
    expect(merge(yes("x"), pass, base).merged).toMatchObject({ stageId: "do", gate: null });
    expect(merge(pass, yes("x"), base).merged).toMatchObject({ stageId: "do", gate: null });
  });
  it("a refused change goes back, and one made since stays", () => {
    const i = make();
    const was = initiativeCopy(i);
    i.fieldValues.goal = "refused";
    const after = initiativeCopy(i);
    i.description = "typed since";
    levelInitiative(i, after, was);
    expect(i).toMatchObject({ description: "typed since", fieldValues: { goal: "g" } });
  });
});

describe("through the store", () => {
  let n = 0;
  const rowOf = (id: string) => (dump("ben_ltkinitiatives") as Record<string, string>[]).find((r) => r.ben_initiativeid === id)!;
  const start = async (over: Partial<Initiative> = {}) => {
    const id = `s${++n}`;
    await saveInitiative(make({ id, ...over }));
    const open = async () => {
      bumpChange("initiatives");
      return (await listInitiatives()).find((x) => x.id === id)!;
    };
    return { id, open };
  };
  afterEach(() => vi.restoreAllMocks());

  it("a copy an hour old puts back nothing, and is brought level", async () => {
    const { id, open } = await start();
    const [ann, bo] = [await open(), await open()];
    bo.description = "Bo's";
    bo.fieldValues.scope = "Bo's";
    await saveInitiative(bo);
    ann.title = "Ann's";
    await saveInitiative(ann);
    expect(rowOf(id)).toMatchObject({ ben_name: "Ann's", ben_description: "Bo's" });
    expect(ann).toMatchObject({ title: "Ann's", description: "Bo's", fieldValues: { goal: "g", scope: "Bo's" } });
  });
  it("a copy made by spreading knows what it was read from", async () => {
    const { id, open } = await start();
    const [ann, bo] = [await open(), await open()];
    bo.description = "Bo's";
    await saveInitiative(bo);
    await saveInitiative({ ...ann, processNodeId: "n9" });
    expect(rowOf(id)).toMatchObject({ ben_description: "Bo's", ben_processnodeid: "n9" });
  });
  it("writes only the columns that changed, and nothing at all for nothing", async () => {
    const { open } = await start();
    const ann = await open();
    const update = vi.spyOn(Ben_ltkinitiativesService, "update");
    ann.flag = "flag";
    ann.flagNote = "help";
    await saveInitiative(ann);
    expect(update.mock.calls.map((c) => c[1])).toEqual([{ ben_flag: "flag", ben_flagnote: "help" }]);
    await saveInitiative(ann);
    expect(update).toHaveBeenCalledTimes(1);
  });
  it("two quick saves of one copy, with somebody else's between", async () => {
    const { id, open } = await start();
    const [ann, bo] = [await open(), await open()];
    bo.description = "Bo's";
    await saveInitiative(bo);
    ann.title = "One";
    const first = saveInitiative(ann);
    ann.method = "Two";
    await Promise.all([first, saveInitiative(ann)]);
    expect(rowOf(id)).toMatchObject({ ben_name: "One", ben_method: "Two", ben_description: "Bo's" });
  });
  it("a save another crossed is laid in again; a newer change is left", async () => {
    const { id, open } = await start();
    const ann = await open();
    const before = rowOf(id).ben_fieldsjson;
    ann.fieldValues.mine = "Ann's";
    ann.roles.team.push(person("m"));
    await saveInitiative(ann);
    // Bo read before Ann's write and wrote after it; the roles moved on
    const row = rowOf(id);
    await Ben_ltkinitiativesService.update(row.ben_ltkinitiativeid, { ben_fieldsjson: JSON.stringify({ ...JSON.parse(before), bo: "Bo's" }), ben_name: "Newer" } as never);
    await new Promise((r) => setTimeout(r, 1900));
    expect(JSON.parse(rowOf(id).ben_fieldsjson)).toEqual({ goal: "g", mine: "Ann's", bo: "Bo's" });
    expect(rowOf(id).ben_name).toBe("Newer");
  });
  it("a change taken back within the second stays back", async () => {
    const { id, open } = await start();
    const ann = await open();
    ann.fieldValues.goal = "x";
    await saveInitiative(ann);
    ann.fieldValues.goal = "g";
    await saveInitiative(ann);
    await new Promise((r) => setTimeout(r, 1900));
    expect(JSON.parse(rowOf(id).ben_fieldsjson)).toEqual({ goal: "g" });
  });
  it("an open charter is brought level, but never under a form", async () => {
    const { id, open } = await start();
    const [ann, bo] = [await open(), await open()];
    bo.roles.team = [...(bo.roles.team ?? []), person("new")];
    await saveInitiative(bo);
    expect(await freshenInitiative(ann)).toBe(null); // a save still to be seen
    expect(ann.roles.team).not.toContainEqual(person("new"));
    await new Promise((r) => setTimeout(r, 1900));
    const picker = [...(ann.roles.team ?? []), person("anns")]; // Ann's picker is open on the old list
    expect(await freshenInitiative(ann, () => false)).toBe(null);
    ann.roles.team = picker;
    await saveInitiative(ann);
    expect(rowOf(id).ben_rolesjson).toContain('"new"');
    expect(rowOf(id).ben_rolesjson).toContain('"anns"');
    await new Promise((r) => setTimeout(r, 1900));
    expect(await freshenInitiative(ann)).toBe(false);
  });
  it("the same field: the later stands, and the other's words are handed on", async () => {
    const { id, open } = await start();
    const [ann, bo] = [await open(), await open()];
    const heard = vi.fn();
    window.addEventListener(INITIATIVE_CLASH_EVENT, (e) => heard((e as CustomEvent).detail), { once: true });
    ann.description = "Ann's";
    await saveInitiative(ann);
    bo.description = "Bo's";
    await saveInitiative(bo);
    expect(rowOf(id).ben_description).toBe("Bo's");
    expect(heard).toHaveBeenCalledWith({ id, i: bo, clashes: [expect.objectContaining({ keys: ["description"], theirs: { description: "Ann's" } })] });
  });
});
