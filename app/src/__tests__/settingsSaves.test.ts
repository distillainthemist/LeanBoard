// Settings saves that a refusal reaches the person from, and edits that are
// asked about before they go (2026-12-31).
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  (globalThis as Record<string, unknown>).window ??= globalThis;
});
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => null }));
import { dump } from "../../harness/dataverseStub";
import { APP_ROW, IMPROVEMENT_SETTINGS_MAX, saveImprovementSettingsJson } from "../store/config";
import composer from "../screens/composer.ts?raw";
import settings from "../screens/settings.ts?raw";
import org from "../screens/settingsOrg.ts?raw";
import template from "../improvement/templateWizard.ts?raw";
import drivers from "../improvement/vdt/settingsTab.ts?raw";
import schema from "../../../data/schema.mjs?raw";

describe("no save of a setting is left to itself", () => {
  const files = import.meta.glob<string>(["../screens/*.ts", "../improvement/**/*.ts", "../problems/*.ts", "../processes/*.ts", "../uat/*.ts", "../health/*.ts"], { query: "?raw", import: "default", eager: true });
  // the stores' own writes: `void` before one is a refusal nobody hears
  const bare = /void (upsert\w+|save(?!Current|Details|d)[A-Z]\w*|set\w+Archived|closeRun|reopenRun|createRun|updateAssignees|updateDescription|deleteTemplate|putDriverPoint|voidCheck|unvoidCheck|discardDraft)\(/g;
  it.each(Object.keys(files))("%s", (f) => {
    // (the directory's "＋ Add" hands its refusal to a second function)
    expect(files[f].replace("void upsertPerson(person).then(\n        () => {", "").match(bare) ?? []).toEqual([]);
  });
});

it("a change carries its value, never the control's: Try again runs it when the control has been put back", () => {
  for (const [f, src] of Object.entries({ settings, template, drivers, org })) {
    const calls = src.match(/\b(?:press\w*|save|changeRole|changeField|sit)\([^\n]*=> [^\n]*\w+\.(?:value|checked)\b/g) ?? [];
    expect(calls.filter((c) => !/reschedule|=> \(\w+\.value = /.test(c)), f).toEqual([]);
  }
});

describe("the Improvement settings", () => {
  beforeEach(() => {
    (dump("ben_ltksitesettingses") as unknown[]).splice(0, 9, { ben_ltksitesettingsid: "s0", ben_site: APP_ROW, ben_improvementsettings: "{}" });
  });
  it("say plainly when they are full, before anything is written", async () => {
    expect(schema).toContain(`ben_improvementsettings: { ...memo(${IMPROVEMENT_SETTINGS_MAX})`);
    await expect(saveImprovementSettingsJson("x".repeat(IMPROVEMENT_SETTINGS_MAX + 1))).rejects.toThrow("no room left");
    expect((dump("ben_ltksitesettingses") as Record<string, unknown>[])[0].ben_improvementsettings).toBe("{}");
    await saveImprovementSettingsJson("x".repeat(IMPROVEMENT_SETTINGS_MAX));
  });
});

describe("a template's board", () => {
  it("has one layout, the designer's, and the pane beside it saves through that", () => {
    expect(template).not.toMatch(/saveManifest\(/);
    expect(template).toMatch(/mountDesigner\(designerDiv!, t\.boardId, board\)/);
    expect(composer).toMatch(/Object\.assign\(target\.link, \{ manifest, save: /);
    // every save of the designer's own draws the pane again
    expect(composer).toMatch(/if \(!byHost\) target\.link\?\.changed\(\)/);
  });
});

describe("what was typed is asked about at every way out", () => {
  it("a template: the guard compares it with what is saved, its name too", () => {
    expect(template).toContain("setLeaveGuard(async () => {");
    expect(template).toContain("JSON.stringify(t) !== saved");
    expect(template.match(/await saveTemplate\(/g)!.length).toBe(3); // the one save, the board's first, a copy
  });
  it("a value driver: the settings' own bar, and before anything that draws the form again", () => {
    expect(settings).toContain("await renderValueDriversSettings(pane, ctx);");
    expect(drivers.match(/mayLeave\(\)/g)!.length).toBeGreaterThanOrEqual(4);
    // the tree is told of a change only when it is stored
    expect(drivers.indexOf("await saveDriver(d)")).toBeLessThan(drivers.indexOf("Object.assign(n, d)"));
  });
});
