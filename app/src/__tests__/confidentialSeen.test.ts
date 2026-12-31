// Who is SHOWN a confidential action (review fault M10, 2027-01-01):
// the real stores over the harness's Dataverse. An initiative's owner and
// sponsor see it from the day it is raised where endorsement is on, and
// the owner of the board above when it is flagged for support.
import { beforeAll, describe, expect, it, vi } from "vitest";
const h = vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= Object.assign(new EventTarget(), { location: { hash: "", href: "http://x/" } });
  g.CustomEvent ??= class extends Event {};
  g.localStorage ??= { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  g.sessionStorage ??= g.localStorage;
  return { me: "raiser" };
});
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: h.me, name: h.me }) }));

import { dump, getClient } from "../../harness/dataverseStub";
import { newAction, type LtkAction } from "../../../shared/schema/actions";
import { ownerAndSponsorIds } from "../improvement/endorsers";
import type { Initiative } from "../improvement/initiativeModel";
import { actionsAwaitingEndorsement, actionsForBoard, actionsForInitiatives, closeAwaitingEndorsement, upsertActions } from "../store/actions";
import { bumpChange } from "../store/changes";
import { listInitiatives, saveInitiative } from "../store/initiatives";

type Row = Record<string, unknown>;
const client = getClient({}) as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
const as = async <T>(who: string, f: () => Promise<T>): Promise<T> => {
  h.me = who;
  try {
    return await f();
  } finally {
    h.me = "raiser";
  }
};
const person = (id: string) => ({ whoId: id, who: id });
const initiative = (id: string, endorsement: boolean): Initiative =>
  ({
    id, title: id, templateId: "", method: "", description: "", singleAction: false, org: { company: "C", site: "S", department: "", area: "" },
    stageId: "plan", status: "active", confidential: false, flag: "", flagNote: "", endorsement, period: "", toPeriod: "", boardId: `init-${id}`,
    snapshot: { stages: [], completeGate: { approverRoles: [] }, roleLabels: {}, metrics: [] },
    roles: { owner: [person("own")], sponsor: [person("spo")], team: [person("mate")] }, priorities: [], fieldValues: {},
    metrics: [], gate: null, stageTargets: {}, alsoOrgs: [], processNodeId: "",
  }) as unknown as Initiative;
const raise = async (id: string, over: Partial<LtkAction> = {}): Promise<LtkAction> => {
  const a = Object.assign(newAction({ source: "card", sourceId: "" }), { description: id, instanceId: `init-${id}:board`, confidential: true, assignees: [{ ...person("doer"), done: false }] }, over);
  await upsertActions([a]);
  return a;
};
const words = (list: LtkAction[]) => list.map((a) => a.description);

beforeAll(async () => {
  await saveInitiative(initiative("on", true));
  await saveInitiative(initiative("off", false));
  await raise("on");
  await raise("off");
});

describe("an initiative's confidential action", () => {
  it("is shown to its owner and sponsor while it is still open, and to no one else of it", async () => {
    for (const [who, sees] of [["own", ["on"]], ["spo", ["on"]], ["mate", []], ["doer", ["on", "off"]]] as const)
      expect([who, words(await as(who, actionsForInitiatives))]).toEqual([who, sees]);
  });

  it("an owner named later sees it, and the one they replaced does not", async () => {
    const i = (await listInitiatives()).find((x) => x.id === "on")!;
    await saveInitiative({ ...i, roles: { ...i.roles, owner: [person("new")] } });
    bumpChange("initiatives");
    expect(words(await as("new", actionsForInitiatives))).toEqual(["on"]);
    expect(words(await as("own", actionsForInitiatives))).toEqual([]);
  });

  it("waits where the endorser finds it; switching endorsement off closes it for someone who cannot see it", async () => {
    const a = (await as("doer", actionsForInitiatives)).find((x) => x.description === "on")!;
    const row = (dump("ben_ltkactions") as Row[]).find((r) => r.ben_actionid === a.id)!;
    row.ben_status = "verify";
    expect(words(await as("spo", actionsAwaitingEndorsement))).toEqual(["on"]);
    expect(await as("mate", () => closeAwaitingEndorsement({ id: "on", boardId: "init-on" }))).toBe(1);
    expect((dump("ben_ltkactions") as Row[]).find((r) => r.ben_actionid === a.id)?.ben_status).toBe("done");
  });

  it("a site's own sponsor stands in only where the initiative names none", () => {
    const std = [{ key: "sponsor", people: { S: [person("site")], T: [person("other")] } }] as never;
    const named = initiative("x", true);
    expect(ownerAndSponsorIds(named, std)).toEqual(["own", "spo"]);
    expect(ownerAndSponsorIds({ ...named, roles: { owner: [person("own")] } }, std)).toEqual(["own", "site"]);
  });
});

describe("a flagged confidential action", () => {
  it("is shown to the owner of the board that reads it, and a save from Home keeps them", async () => {
    await client.createRecordAsync("ben_ltkboards", { ben_boardid: "low", ben_name: "Low", ben_manifestjson: JSON.stringify({ slots: [] }) });
    await client.createRecordAsync("ben_ltkboards", {
      ben_boardid: "high",
      ben_name: "High",
      ben_manifestjson: JSON.stringify({ slots: [{ cardId: "ev", cardType: "EscalationViewer", settingsJSON: { board: { source: { boardId: "low" } } } }] }),
      ben_occurrencesettings: JSON.stringify({ meeting: { owner: person("boss"), org: { site: "S" } } }),
    });
    bumpChange("boards");
    const a = Object.assign(newAction({ source: "card", sourceId: "" }), { description: "flagged", instanceId: "low:fish", confidential: true, escalated: true, assignees: [{ ...person("doer"), done: false }] });
    await upsertActions([a], "low");
    expect(words(await as("boss", () => actionsForBoard("low")))).toEqual(["flagged"]);
    expect(words(await as("own", () => actionsForBoard("low")))).toEqual([]);
    a.description = "flagged, reworded";
    await upsertActions([a]); // Home names no board
    expect(words(await as("boss", () => actionsForBoard("low")))).toEqual(["flagged, reworded"]);
  });
});
