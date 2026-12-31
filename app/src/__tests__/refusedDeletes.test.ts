// A refused delete is said (independent review, 2026-12-31). The SDK answers
// a delete it was refused with success:false; the generated services drop
// that answer, so a mark taken off read as saved and came back.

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
import { removeRow } from "../store/dv";
import { applySeries, deleteSeriesAt, listSeries, retrySeries, seriesUnsaved } from "../store/series";
import { writePeople } from "../store/actionPeople";
import { deletePriority } from "../store/priorities";
import { deleteEntries } from "../store/messageMarks";
import { Ben_ltkcardseriesesService as Series } from "../generated/services/Ben_ltkcardseriesesService";
import { Ben_ltkactionpersonsService as People } from "../generated/services/Ben_ltkactionpersonsService";
import { placed } from "../store/placed";
import { Ben_ltkprioritiesService } from "../generated/services/Ben_ltkprioritiesService";

const client = getClient({});
const REFUSED = { success: false, error: { message: "Principal user is missing prvDelete" } };
const refuse = (answer: object = REFUSED) => vi.spyOn(client, "deleteRecordAsync").mockResolvedValue(answer as never);
beforeEach(() => void vi.restoreAllMocks());

const mark = { key: "S", date: "2026-12-31", shift: "-", value: "issue" };

describe("a mark taken off", () => {
  it("that Dataverse refuses is kept, and goes with Try again", async () => {
    await applySeries("b", "c", [mark]);
    const no = refuse();
    await expect(applySeries("b", "c", [], [mark])).rejects.toThrow("prvDelete");
    expect(seriesUnsaved("b", "c")).toBe(true);
    expect(await listSeries("b", "c", "2026-12-31", "2026-12-31")).toHaveLength(1);
    no.mockRestore();
    await retrySeries("b", "c");
    expect(await listSeries("b", "c", "2026-12-31", "2026-12-31")).toHaveLength(0);
    expect(seriesUnsaved("b", "c")).toBe(false);
  });
  it("that somebody else has taken off already is no failure", async () => {
    refuse({ success: false, error: { message: "Delete record operation failed: Entity 'ben_ltkcardseries' With Id = 1 Does Not Exist" } });
    await expect(removeRow(Series, "1")).resolves.toBeUndefined();
  });
});

describe("the other deletes a person is told about", () => {
  it("a removed metric's readings", async () => {
    await applySeries("b", "m", [mark]);
    refuse();
    await expect(deleteSeriesAt("b", "m")).rejects.toThrow("prvDelete");
  });
  it("a person taken off an action: the action still counts as unsaved", async () => {
    await People.create({ ben_whoid: "u2", ben_actionid: "a1" } as never);
    const no = refuse();
    await expect(writePeople("a1", "g", ["u2"], [])).rejects.toThrow("prvDelete");
    no.mockRestore();
    await writePeople("a1", "g", [], []); // the next save of it looks again
    expect((await People.getAll({ filter: "ben_actionid eq 'a1'" })).data).toEqual([]);
  });
  it("a thread's entries, and a priority", async () => {
    refuse();
    await expect(deleteEntries(["e1"])).rejects.toThrow("prvDelete");
    await expect(deletePriority({ id: "p", rowId: "r", parentId: "", org: {} } as never, { priorities: [], assignments: [] } as never)).rejects.toThrow("prvDelete");
  });
  it("through the door the tables of places go by", async () => {
    refuse();
    await expect(removeRow(placed(Ben_ltkprioritiesService, "priorities"), "r")).rejects.toThrow("prvDelete");
  });
});

describe("a store's delete", () => {
  const sources = import.meta.glob(["../store/*.ts", "../health/store.ts", "../uat/store.ts", "../docs/*[sS]tore.ts", "../docs/fieldUi/store.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
  it("is asked for its answer", () => {
    // these four take theirs from a settings screen that must say it first,
    // and a meeting's own clearing up (listed for Ben, 2026-12-31)
    const left = ["docs/docsStore.ts", "store/instances.ts", "store/templates.ts", "store/valueDrivers.ts"];
    const bare = Object.entries(sources).filter(([, src]) => /Service\.delete\(/.test(src)).map(([p]) => p.replace("../", ""));
    expect(bare.sort()).toEqual(left);
  });
});
