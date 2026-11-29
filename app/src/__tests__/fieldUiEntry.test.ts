// "Field interfaces…" in the Documents menu (docs/fieldUi/entry.ts) —
// field-interface plan, stage 6.

import { describe, expect, it } from "vitest";
import { entryGroups } from "../docs/fieldUi/entry";
import { emptyInterface } from "../docs/fieldUi/model";

const fi = (id: string, site: string) => ({ ...emptyInterface(), id, name: id, site });
const ALL = [fi("bb1", "Bell Bay"), fi("we1", "Weipa"), fi("co1", ""), fi("bb2", "Bell Bay")];
const shape = (g: { title: string; rows: { id: string }[] }[]) => g.map((x) => [x.title, x.rows.map((r) => r.id)]);

describe("the interfaces a person is offered from Documents", () => {
  it("their own site's, then the whole company's, in the order given", () => {
    expect(shape(entryGroups(ALL, { role: "user", site: "bell bay" }))).toEqual([
      ["Bell Bay", ["bb1", "bb2"]],
      ["Whole company", ["co1"]],
    ]);
    expect(shape(entryGroups(ALL, { role: "user", site: "" }))).toEqual([["Whole company", ["co1"]]]);
    expect(entryGroups([fi("we1", "Weipa")], { role: "siteadmin", site: "Bell Bay" })).toEqual([]);
  });

  it("a super admin is offered every site's, their own first", () => {
    expect(shape(entryGroups(ALL, { role: "superadmin", site: "Weipa" }))).toEqual([
      ["Weipa", ["we1"]],
      ["Bell Bay", ["bb1", "bb2"]],
      ["Whole company", ["co1"]],
    ]);
  });
});
