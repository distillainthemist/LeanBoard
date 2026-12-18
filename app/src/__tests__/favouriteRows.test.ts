// Favourites with their column values (docs/favouriteRows.ts) — Ben,
// 2026-11-30: a favourite showed its name and nothing else.

import { describe, expect, it } from "vitest";
import { bareFavourite, favouriteRows } from "../docs/favouriteRows";
import { DocRow, buildRenderViewXml, fileKindOf } from "../docs/rows";
import type { FavDoc } from "../docs/views";

const fav = (n: number, listId = "L1"): FavDoc => ({ uniqueId: `0000000${n}-aaaa-4bbb-8ccc-00000000000${n}`, name: `Doc ${n}.pdf`, ext: "pdf", serverUrl: `/sites/dms/${listId}/Doc ${n}.pdf`, listId });
const row = (f: FavDoc, id: number, over: Partial<DocRow> = {}): DocRow => ({ id, uniqueId: f.uniqueId.toUpperCase(), name: f.name, ext: f.ext, serverUrl: f.serverUrl, listId: f.listId.toLowerCase(), modified: "2026-11-01T00:00:00Z", values: { DocType: "Procedure" }, ...over });

describe("the query for a set of files", () => {
  it("asks by unique id, or by path, with the fields wanted", () => {
    const byId = buildRenderViewXml({ uniqueIdIn: ["{00000001-AAAA-4BBB-8CCC-000000000001}", " "], fields: ["DocType"], scope: "recursive" });
    expect(byId).toContain('<In><FieldRef Name="UniqueId"/><Values><Value Type="Guid">00000001-AAAA-4BBB-8CCC-000000000001</Value></Values></In>');
    expect(byId).toContain('Scope="RecursiveAll"');
    expect(byId).toContain('<FieldRef Name="DocType"/>');
    expect(buildRenderViewXml({ fileRefIn: ["/sites/dms/L1/A & B.pdf"] })).toContain('<In><FieldRef Name="FileRef"/><Values><Value Type="Text">/sites/dms/L1/A &amp; B.pdf</Value></Values></In>');
    expect(buildRenderViewXml({})).not.toContain('Name="UniqueId"/><Values>');
  });
});

describe("favourites with their columns", () => {
  it("one question per library, by unique id; each favourite takes its row's values and item number", async () => {
    const favs = [fav(1), fav(2, "L2"), fav(3)];
    const asked: string[] = [];
    const rows = await favouriteRows(
      favs,
      (listId) => (listId === "l1" ? ["DocType"] : []),
      async (listId, xml) => {
        asked.push(`${listId}:${xml.includes('Name="UniqueId"/><Values>') ? "id" : "path"}:${xml.includes('<FieldRef Name="DocType"/>') ? "DocType" : "-"}`);
        return { rows: favs.filter((f) => f.listId.toLowerCase() === listId).map((f, i) => row(f, 10 + i)), error: "" };
      }
    );
    expect(asked.sort()).toEqual(["l1:id:DocType", "l2:id:-"]);
    expect(rows.map((r) => [r.name, r.id, r.values.DocType])).toEqual([
      ["Doc 1.pdf", 10, "Procedure"],
      ["Doc 2.pdf", 10, "Procedure"],
      ["Doc 3.pdf", 11, "Procedure"],
    ]);
    // the favourite's own id and library spelling are kept, so the star still matches
    expect(rows[0].uniqueId).toBe(favs[0].uniqueId);
    expect(rows[1].listId).toBe("L2");
  });

  it("what the id does not bring back is asked for by path, and a renamed file shows its new name", async () => {
    const favs = [fav(1), fav(2)];
    const asked: string[] = [];
    const rows = await favouriteRows(
      favs,
      () => [],
      async (_l, xml) => {
        const byId = xml.includes('Name="UniqueId"/><Values>');
        asked.push(byId ? "id" : "path");
        // a library that answers nothing by unique id
        if (byId) return { rows: [row(favs[0], 5, { name: "Doc 1 renamed.pdf" })], error: "" };
        expect(xml).toContain("/sites/dms/L1/Doc 2.pdf");
        expect(xml).not.toContain("/sites/dms/L1/Doc 1.pdf");
        return { rows: [row(favs[1], 6, { uniqueId: "somethingelse" })], error: "" };
      }
    );
    expect(asked).toEqual(["id", "path"]);
    expect(rows.map((r) => [r.name, r.id])).toEqual([
      ["Doc 1 renamed.pdf", 5],
      ["Doc 2.pdf", 6],
    ]);
  });

  it("a favourite that cannot be read is still listed, by its name", async () => {
    const favs = [fav(1), fav(2, "L2"), { ...fav(3), listId: "" }];
    const rows = await favouriteRows(favs, () => [], async (listId) => {
      if (listId === "l2") throw new Error("offline");
      return { rows: [], error: "The request could not be sent" };
    });
    expect(rows).toEqual(favs.map(bareFavourite));
    expect(rows.every((r) => r.id === 0)).toBe(true);
    expect(await favouriteRows([], () => [], async () => ({ rows: [], error: "" }))).toEqual([]);
  });
});

// issue review 2026-12-17, issue 13: the health report's export says
// what kind of file each document is
describe("what kind of file a name is", () => {
  it("names the family where there is one", () => {
    expect(fileKindOf("Work Instruction.docx")).toBe("Word");
    expect(fileKindOf("old.DOC")).toBe("Word");
    expect(fileKindOf("register.xlsx")).toBe("Excel");
    expect(fileKindOf("macro.xlsm")).toBe("Excel");
    expect(fileKindOf("deck.pptx")).toBe("PowerPoint");
    expect(fileKindOf("flow.vsdx")).toBe("Visio");
    expect(fileKindOf("signed.pdf")).toBe("PDF");
  });
  it("gives the extension in capitals otherwise, and nothing for a name with none", () => {
    expect(fileKindOf("drawing.dwg")).toBe("DWG");
    expect(fileKindOf("photo.v2.jpeg")).toBe("JPEG");
    expect(fileKindOf("README")).toBe("");
    expect(fileKindOf(".hidden")).toBe("");
  });
});
