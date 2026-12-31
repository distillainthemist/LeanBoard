// Names in Organisation (2026-12-31): adding a site under an archived
// one's name, or a live one's in other capitals, wrote an empty tree over
// it; renaming one so left every later save refused.
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= globalThis;
  g.dispatchEvent ??= () => true;
});
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => null }));
import { dump } from "../../harness/dataverseStub";
import { orgRef } from "../../../shared/schema/orgAddress";
import { nameProblem, sameName } from "../screens/orgNames";
import org from "../screens/settingsOrg.ts?raw";
import { addSite, APP_ROW, archivedSites, orgJson } from "../store/config";
import { renamePlaces, setArchived, setUp } from "../store/placeWork";
import { dropNames, placesAfresh } from "../store/places";

const T = (n: string) => dump(n) as Record<string, unknown>[];
const depts = (site: string) => JSON.parse(String(T("ben_ltksitesettingses").find((r) => r.ben_site === site)!.ben_departments)).map((d: { department: string }) => d.department);
beforeEach(() => {
  T("ben_ltkplaces").splice(0);
  T("ben_ltksitesettingses").splice(0, 99,
    { ben_ltksitesettingsid: "s0", ben_site: APP_ROW, ben_companies: '["Co"]' },
    { ben_ltksitesettingsid: "s1", ben_site: "Weipa", ben_company: "Co", ben_departments: '[{"department":"Mining","areas":["Bake"]},{"department":"Port","areas":[]}]' },
    { ben_ltksitesettingsid: "s2", ben_site: "Gove", ben_company: "Co", ben_departments: '[{"department":"Smelter","areas":[]}]', ben_isarchived: true }
  );
  dropNames();
});

describe("a name that is taken", () => {
  const site = (name: string, over: object = {}) => nameProblem({ kind: "site", name, live: ["Weipa", "Médoc"], archived: false, ...over });
  it("is found whatever its capitals, accents and spaces", () => {
    expect(site(" weipa ")).toBe("There is already a site called “Weipa”.");
    expect(site("Medoc")).toContain("“Médoc”");
    expect(site("Gove")).toBe("");
    expect(site("a|b")).toContain("cannot contain");
    expect(sameName("Port  North", "port north")).toBe(true);
  });
  it("by an archived one is said, and one's own name may change its capitals", () => {
    expect(site("Gove", { archived: true })).toContain("is archived. Restore it");
    expect(site("WEIPA", { from: "Weipa" })).toBe("");
    expect(site("Weipa", { from: "Gove" })).toContain("already");
  });
});

describe("the store never writes over a site that is there", () => {
  it("a new site is made, one with a row already is refused with its tree untouched", async () => {
    await setUp();
    for (const name of ["Gove", "weipa"]) await expect(addSite(name, "Co")).rejects.toThrow("already");
    expect([depts("Weipa"), depts("Gove"), await archivedSites()]).toEqual([["Mining", "Port"], ["Smelter"], ["Gove"]]);
    await addSite("Andoom", "Co");
    expect(JSON.parse(await orgJson())).toEqual(expect.arrayContaining([{ site: "Andoom", departments: [] }]));
  });
  it("a rename to a name another has is refused before anything is written", async () => {
    await setUp();
    for (const to of ["Gove", "gove"]) await expect(renamePlaces([{ at: orgRef("", "Weipa"), to }])).rejects.toThrow("Gove");
    await expect(renamePlaces([{ at: orgRef("", "Weipa", "Mining"), to: "PORT" }])).rejects.toThrow("Port");
    expect((await placesAfresh()).list.map((p) => p.was).flat()).toEqual([]);
    const port = (await placesAfresh()).named(orgRef("", "Weipa", "Port"))!;
    await setArchived(port, true);
    await expect(renamePlaces([{ at: orgRef("", "Weipa", "Mining"), to: "Port" }])).rejects.toThrow("archived");
    // one's own name in other capitals, and two that swap
    await renamePlaces([{ at: orgRef("", "Weipa"), to: "WEIPA" }]);
    await setArchived(port, false);
    await renamePlaces([{ at: orgRef("", "WEIPA", "Mining"), to: "x" }, { at: orgRef("", "WEIPA", "Port"), to: "Mining" }, { at: orgRef("", "WEIPA", "x"), to: "Port" }]);
    expect((await placesAfresh()).get(port.id)!.name).toBe("Mining");
  });
});

it("every add and every rename in the editor asks", () => {
  const asked = org.match(/mayBe\("(company|site|department|area)"/g) ?? [];
  expect(asked.sort()).toEqual(["company", "site", "department", "area"].flatMap((k) => [`mayBe("${k}"`, `mayBe("${k}"`]).sort());
  expect(org).not.toMatch(/saveSiteDepartments\(name, \[\]\)/);
});
