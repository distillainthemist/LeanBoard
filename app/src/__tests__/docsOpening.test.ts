// Documents opens with ONE list, asks a link's document for a few columns,
// and keeps the reader's place (2026-12-29). The screen itself is seen in
// the hub's harness (hub.html?org=300#/documents); these hold the lines a
// later edit could undo without anything going red.

import { describe, expect, it } from "vitest";
import { rowFieldsToOpen } from "../docs/openWords";
import screenSrc from "../docs/docsScreen.ts?raw";
import soloSrc from "../docs/docSolo.ts?raw";
import listSrc from "../docs/listView.ts?raw";
import tilesSrc from "../docs/docsTiles.ts?raw";

describe("Documents opening", () => {
  it("nothing is read for the list before the opening load", () => {
    const load = screenSrc.slice(screenSrc.indexOf("const load = async (reset: boolean"));
    expect(load.indexOf("if (!opened) return;")).toBeGreaterThan(0);
    expect(load.indexOf("if (!opened) return;")).toBeLessThan(load.indexOf("buildFeeds()"));
    expect(screenSrc).toContain("Promise.all(openingFilters)");
  });
  it("a document's own link asks for what its view can show, never every column", () => {
    expect(soloSrc).toContain("fields: gate");
    expect(soloSrc).not.toMatch(/fields:\s*lib\.config\.columns/);
    expect(rowFieldsToOpen(new Set(["Status", "DocId", "Owner"]), [], ["Status", "", "DocId", "NotHere"]).gate).toEqual(["Status", "DocId"]);
  });
  it("a changed row leaves the list where it was; only an emptied one goes to the top", () => {
    for (const src of [listSrc, tilesSrc]) {
      expect(src).toMatch(/const at = rows\.length === 0 \? 0 : \w+\.scrollTop/);
      expect(src).not.toMatch(/scrollTop = 0;/);
    }
  });
});
