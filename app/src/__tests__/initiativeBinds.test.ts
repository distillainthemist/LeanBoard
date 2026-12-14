// WHICH cards take the initiative's binding is ONE rule (issue review
// 2026-12-13, report 8). The board overview and the focused card view
// each decided for themselves; from v0.96.0 the focused view gave the
// binding to the charter card alone, and an opened links card lost its
// working folder.

import { describe, expect, it } from "vitest";
import { initiativeBinds, WORKING_FOLDER } from "../store/tiles";

const charter = { config: { canvasJSON: JSON.stringify({ cols: 2, fields: [{ id: "a", bound: "title" }, { id: "b", bound: "" }, { id: "c", bound: "field:context" }] }) } };

describe("which cards take the initiative's binding", () => {
  it("the charter card: the header targets its fields are bound to", () => {
    expect(initiativeBinds("CanvasCard", charter)).toEqual(["title", "field:context"]);
  });

  it("a charter with nothing bound still takes it (an empty list, not none)", () => {
    expect(initiativeBinds("CanvasCard", {})).toEqual([]);
  });

  it("the links card: the working folder", () => {
    expect(initiativeBinds("LinksCard", {})).toEqual([WORKING_FOLDER]);
    expect(WORKING_FOLDER).toBe("field:workingFolder");
  });

  it("every other card: none, so nothing is built for it", () => {
    for (const type of ["ActionBoard", "Raci", "KpiTrendCard", "MetricsCard", "Fishbone", ""]) expect(initiativeBinds(type, charter)).toBeNull();
  });
});
