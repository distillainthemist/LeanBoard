// The settings faults of the independent review's second group (S12 to
// S15, 2027-01-01), and deletes that are refused.
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= Object.assign(new EventTarget(), { location: { hash: "", href: "http://x/" } });
  g.localStorage ??= { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  g.sessionStorage ??= g.localStorage;
});
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "u1", name: "One" }) }));

import { getClient } from "../../harness/dataverseStub";
import { answer, criteriaFor, HealthCriterion, newQuestion, parseHealthSiteConfig, parseHealthStandard, scoreFor } from "../health/model";
import { namesDriver, usesWords } from "../improvement/vdt/driverUses";
import { migrateSiteFromType } from "../processes/migrate";
import { archivedRootOf, buildProcessTree, liveRootOf, ProcessNode, processTermPaths, strandedNodes, subtreeOf } from "../processes/model";
import { bumpChange } from "../store/changes";
import { listProcessNodes, saveProcessNodes } from "../store/processes";
import { deleteScenario } from "../store/valueDrivers";
import { failedCases, progressByPersona, UatResult, UatRun } from "../uat/model";

const client = getClient({}) as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
beforeEach(() => void vi.restoreAllMocks());

describe("health checks: each question has an answer of its own", () => {
  const crit = (key: string, ...texts: string[]): HealthCriterion => ({ key, title: key, description: "", site: "", questions: texts.reduce<HealthCriterion["questions"]>((q, t) => [...q, newQuestion(t, "yesno", q.map((x) => x.key))], []) });
  const std = parseHealthStandard("");
  std.standard.cadence = [crit("safety", "Is there an owner?"), crit("quality", "Is there an owner?", "Were all of the actions from the previous meeting closed?")];
  const site = parseHealthSiteConfig("", "S");
  site.criteria.cadence = [crit("local", "Were all of the actions from the previous meeting reviewed?")];
  const all = criteriaFor("cadence", std, site);
  const keys = all.flatMap((c) => c.questions.map((q) => q.key));

  it("the same words under two criteria, and two that begin alike", () => {
    expect(new Set(keys).size).toBe(4);
    expect(keys[0]).toBe("is-there-an-owner"); // the first keeps the key it had
    expect(criteriaFor("cadence", std, site).flatMap((c) => c.questions.map((q) => q.key))).toEqual(keys);
    // the definitions themselves are not touched
    expect(std.standard.cadence[1].questions[0].key).toBe("is-there-an-owner");
  });
  it("one tick scores once", () => {
    const s = scoreFor(all, answer({}, all[0].questions[0], "yes"));
    expect([s.got, s.remaining, s.perCriterion.map((c) => c.got)]).toEqual([1, 3, [1, 0, 0]]);
  });
});

describe("test results: each tester's latest one counts", () => {
  const run = { cases: [{ id: "A", persona: "owner" }, { id: "B", persona: "owner" }], assignees: [] } as unknown as UatRun;
  const r = (caseId: string, testerEmail: string, outcome: string, at: string) => ({ caseId, testerEmail, outcome, at }) as unknown as UatResult;
  it("failed and later passed is passed; failed for another tester still fails", () => {
    const results = [r("A", "ann", "pass", "2026-12-02"), r("A", "ann", "fail", "2026-12-01"), r("B", "ann", "pass", "2026-12-02"), r("B", "bo", "blocked", "2026-12-01")];
    expect(progressByPersona(run, results)[0].progress).toMatchObject({ pass: 1, fail: 0, blocked: 1, untested: 0 });
    expect(failedCases(run, results).map((c) => c.id)).toEqual(["B"]);
  });
});

describe("a site's process hierarchy", () => {
  const n = (nodeId: string, level: number, parentId: string, over: Partial<ProcessNode> = {}): ProcessNode => ({ rowId: "", nodeId, parentId, level: level as never, name: nodeId, order: 10, termId: "", aliases: {}, archived: false, site: "", centralId: "", ...over });
  const type = [n("T", 0, ""), n("T1", 1, "T"), n("T2", 1, "T")];
  const nodes = async () => {
    bumpChange("processes");
    return buildProcessTree(await listProcessNodes());
  };

  it("archived whole, it is no hierarchy to work with, and comes back whole", () => {
    const site = [n("R", 0, "", { site: "S", archived: true }), n("R1", 1, "R", { site: "S", archived: true }), n("R2", 2, "R1", { site: "S", archived: true })];
    const tree = buildProcessTree(site);
    expect([liveRootOf(tree, "s"), subtreeOf(tree, "R").map((x) => x.nodeId)]).toEqual(["", ["R", "R1", "R2"]]);
    const back = buildProcessTree(subtreeOf(tree, "R").map((x) => ({ ...x, archived: false })));
    expect([liveRootOf(back, "S"), processTermPaths(back).map((p) => p.path)]).toEqual(["R", [["R"], ["R", "R1"], ["R", "R1", "R2"]]]);
  });

  it("of two archived trees the fuller one comes back", () => {
    const old = { site: "S", archived: true };
    const tree = buildProcessTree([n("E", 0, "", old), n("R", 0, "", old), n("R1", 1, "R", old), n("X", 0, "", { ...old, site: "Other" })]);
    expect([archivedRootOf(tree, "s")?.nodeId, archivedRootOf(tree, "None")]).toEqual(["R", null]);
  });

  it("a clone refused half way can be tried again, and leaves one tree", async () => {
    await saveProcessNodes(type);
    const real = client.createRecordAsync.bind(client);
    let made = 0;
    const spy = vi.spyOn(client, "createRecordAsync").mockImplementation(async (...a) => (a[0] === "ben_ltkprocessnodes" && ++made > 1 ? { success: false, error: { message: "refused" } } : real(...a)));
    await expect(migrateSiteFromType("Works", "T")).rejects.toThrow("refused");
    spy.mockRestore();
    const half = await nodes();
    expect([liveRootOf(half, "Works"), strandedNodes(half, "Works").length]).toEqual(["", 1]);
    const r = await migrateSiteFromType("Works", "T");
    expect([r.error, r.nodes, r.again]).toEqual(["", 3, undefined]);
    const tree = await nodes();
    expect(strandedNodes(tree, "Works")).toEqual([]);
    expect(processTermPaths(tree).map((p) => p.path.join(" > "))).toEqual(["Works", "Works > T1", "Works > T2"]);
    expect((await migrateSiteFromType("Works", "T")).error).toContain("already has a process hierarchy");
  });
});

describe("removing a value driver", () => {
  it("knows a link wherever a card or a metric keeps one", () => {
    const ids = new Set(["d1"]);
    expect(namesDriver({ driver: { site: "S", driverId: "d1" } }, ids)).toBe(true);
    expect(namesDriver({ config: { metrics: [{ key: "m", driverId: "d2" }, { key: "k", driverId: "d1" }] } }, ids)).toBe(true);
    expect(namesDriver({ title: "d1", driver: { driverId: "d2" } }, ids)).toBe(false);
  });
  it("says what goes back to readings of its own", () => {
    expect(usesWords({ cards: 0, initiatives: 0, priorities: 0 })).toBe("");
    expect(usesWords({ cards: 1, initiatives: 0, priorities: 0 })).toBe("1 card takes readings from it. It will go back to its own, which may be empty.");
    expect(usesWords({ cards: 2, initiatives: 1, priorities: 1 })).toBe("2 cards, 1 initiative and 1 priority take readings from it. They will go back to their own, which may be empty.");
    expect(usesWords(null)).toContain("could not check");
  });
});

describe("a delete that is refused", () => {
  it("throws, so the person is told", async () => {
    vi.spyOn(client, "deleteRecordAsync").mockResolvedValue({ success: false, error: { message: "no privilege" } });
    await expect(deleteScenario("x")).rejects.toThrow("no privilege");
  });
});
