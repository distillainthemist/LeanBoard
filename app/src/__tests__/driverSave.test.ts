// Two people on one value driver: one its structure (Settings), one its
// numbers (Home). The real store over the harness's Dataverse.
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= globalThis;
});
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "u1", name: "One" }) }));
import { dump } from "../../harness/dataverseStub";
import { Ben_ltkvaluedriversService } from "../generated/services/Ben_ltkvaluedriversService";
import { setValue, type DriverNode } from "../improvement/vdt/model";
import { bumpChange } from "../store/changes";
import { listDrivers, saveDriver } from "../store/valueDrivers";

const rows = () => dump("ben_ltkvaluedrivers") as Record<string, unknown>[];
const other = { whoId: "u2", who: "Two" };
const opened = async (): Promise<DriverNode> => {
  bumpChange("drivers"); // a window of its own reads for itself
  return (await listDrivers("Weipa"))[0];
};
beforeEach(() => {
  rows().splice(0, rows().length, {
    ben_ltkvaluedriverid: "g1", ben_driverid: "d1", ben_site: "Weipa", ben_name: "Volume", ben_unit: "kL", ben_formula: "", ben_cadence: "monthly", ben_aggregate: "sum",
    ben_formatjson: '{"decimals":0,"scale":"","percent":false,"rows":{"plan":true,"forecast":true,"lsl":false,"usl":false}}',
    ben_trackingjson: '{"kind":"value","options":[]}', ben_order: 1, ben_valuesjson: '{"2026":{"plan":100}}', ben_historyjson: "[]",
  });
  bumpChange("drivers");
});

describe("a value driver saved by two people", () => {
  it("numbers entered from an older copy leave a new name and format as they are", async () => {
    const [finance, admin] = [await opened(), await opened()];
    admin.name = "Saleable volume";
    admin.format = { ...admin.format, decimals: 2 };
    await saveDriver(admin);
    setValue(finance, "2026", "plan", 120, other, "2026-12-31T00:00:00Z");
    await saveDriver(finance);
    expect(rows()[0]).toMatchObject({ ben_name: "Saleable volume" });
    expect(JSON.parse(String(rows()[0].ben_formatjson)).decimals).toBe(2);
    expect(JSON.parse(String(rows()[0].ben_valuesjson))).toEqual({ "2026": { plan: 120 } });
    expect([finance.name, finance.values["2026"].plan]).toEqual(["Saleable volume", 120]); // the copy is brought level
  });
  it("a structure saved from an older copy leaves newer numbers and their record as they are", async () => {
    const [finance, admin] = [await opened(), await opened()];
    setValue(finance, "2026", "plan", 120, other, "2026-12-31T00:00:00Z");
    setValue(finance, "2026", "forecast", 90, other, "2026-12-31T00:00:01Z");
    await saveDriver(finance);
    admin.unit = "ML";
    setValue(admin, "2027", "plan", 5, { whoId: "u1", who: "One" }, "2026-12-31T00:00:02Z");
    await saveDriver(admin);
    expect(rows()[0].ben_unit).toBe("ML");
    expect(JSON.parse(String(rows()[0].ben_valuesjson))).toEqual({ "2026": { plan: 120, forecast: 90 }, "2027": { plan: 5 } });
    expect((JSON.parse(String(rows()[0].ben_historyjson)) as { who: string }[]).map((h) => h.who)).toEqual(["One", "Two", "Two"]);
  });
  it("a spread copy is still known for the row it was read from, and nothing changed writes nothing", async () => {
    const [mine, theirs] = [await opened(), await opened()];
    theirs.name = "New";
    await saveDriver(theirs);
    const write = vi.spyOn(Ben_ltkvaluedriversService, "update");
    await saveDriver({ ...mine });
    expect(write).not.toHaveBeenCalled();
    await saveDriver({ ...mine, processNodeId: "p1" });
    expect(write.mock.calls.map((c) => c[1])).toEqual([{ ben_processnodeid: "p1" }]);
    write.mockRestore();
  });
  it("one removed meanwhile is not made again", async () => {
    const mine = await opened();
    rows().splice(0, 1);
    mine.name = "Back";
    await expect(saveDriver(mine)).rejects.toThrow("removed");
    expect(rows()).toHaveLength(0);
  });
});
