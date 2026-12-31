// What a save of a document's details writes, and when it is refused
// (Ben, 2026-12-31, "Fix the 35": document faults 1, 3, 5 and 8), against
// a SharePoint held in memory (docWorld.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeEl, fakePage } from "./docFakeDom";
import * as W from "./docWorld";
import type { AddFieldValue, SpField } from "../docs/model";
import { touchedField } from "../docs/clearFields";
import { compareLive, quietSince } from "../docs/liveCheckModel";
import { cancelPlan } from "../docs/cancelRevisionModel";
import { parseRenderPage } from "../docs/rows";

const h = vi.hoisted(() => ({ values: new Map<string, unknown>(), fields: [] as unknown[], changed: () => undefined as void }));
vi.mock("../docs/sp", async () => (await import("./docWorld")).sp);
vi.mock("../runtime", async () => ({ currentViewer: () => W.ME }));
vi.mock("../docs/docsStore", () => ({ docsConfig: async () => ({ libraries: [] }) }));
vi.mock("../prompts", () => ({ promptConfirm: async () => true }));
vi.mock("../help/help", () => ({ helpName: (_n: string, e: unknown) => e }));
vi.mock("../../../shared/ui/helpName", () => ({ helpPopup: () => undefined }));
vi.mock("../docs/libraryFields", () => ({ loadLibraryFields: async () => ({ ok: true, status: "", fields: h.fields }) }));
vi.mock("../docs/fieldEditors", async () => {
  const { FakeEl: E } = await import("./docFakeDom");
  const kind = (f: SpField) => (f.isTaxonomy ? "taxonomy" : f.type.startsWith("User") ? "person" : "text");
  return {
    editorKind: kind,
    requiredMark: () => new E("sup"),
    stillNeeded: (x: string[]) => x.join(", "),
    missingEditors: () => [],
    // a form that holds what it was opened with, until a test types
    buildFieldEditors: (o: { box: FakeEl; fields: SpField[]; initial?: Map<string, Record<string, unknown>>; onChange: () => void }) => {
      h.changed = o.onChange;
      o.box.textContent = "";
      return o.fields.map((f) => {
        const row = new E("div");
        row.className = "app-docs-addfield";
        row.dataset.internal = f.internal;
        o.box.append(row);
        const was = o.initial?.get(f.internal) ?? {};
        const k = kind(f);
        const first: AddFieldValue = k === "person" ? { internal: f.internal, kind: k, people: (was.people as never) ?? [] } : k === "taxonomy" ? { internal: f.internal, kind: k, ...((was.term as object) ?? { termId: "", label: "" }) } : { internal: f.internal, kind: "text", text: (was.text as string) ?? "" };
        const read = () => (h.values.get(f.internal) as AddFieldValue | undefined) ?? first;
        return { field: f, kind: k, read, isEmpty: () => (read().text ?? read().termId ?? "") === "" && (read().people ?? []).length === 0 };
      });
    },
  };
});
vi.mock("../docs/accessGates", () => {
  const src = async () => ({ restricted: false, hint: "" });
  return { reviewerPeopleSource: src, poolPeopleSource: src };
});
vi.mock("../docs/peopleField", async () => {
  const { FakeEl: E } = await import("./docFakeDom");
  return { landed: () => () => null, docPeopleBox: (o: { onPick: (p: unknown) => void }) => ((globalThis as unknown as { pick: unknown }).pick = o.onPick, { el: new E("div"), input: new E("input") }) };
});

const { w, v } = W;
const field = (internal: string, type = "Text"): SpField => ({ internal, title: internal, type, choices: [], isTaxonomy: type.startsWith("Tax"), termSetId: "", required: false });
const lib = { listId: "l1", name: "Standards", libType: "standard", config: { title: "Standards", columns: ["Status", "Notes", "Area", "Approvers"].map((internal) => ({ internal, available: true })) } };
let host: FakeEl;
let done = 0;
beforeEach(() => {
  vi.useFakeTimers();
  host = fakePage();
  done = 0;
  h.values = new Map();
  h.fields = [field("Notes"), field("Area"), field("Approvers", "UserMulti")];
});
afterEach(() => vi.useRealTimers());
const pass = async (ms = 1000): Promise<void> => void (await vi.advanceTimersByTimeAsync(ms));
const press = async (label: string, ms = 1000): Promise<void> => {
  host.button(label).click();
  await pass(ms);
};
const said = (): string => host.querySelectorAll(".app-docs-addstatus").map((e) => e.textContent).join(" ");
const facing = (stage: string) => ["approved", "superseded", "obsolete"].includes(stage);
const approved = () => [v("2.0", "Approved", "approved text", 0)];
const KAT = { title: "Kat Lee", email: "kat@x.test" };

describe("Edit properties", () => {
  const edit = async (at: W.Version, held = false) => {
    const { openEditProperties } = await import("../docs/editProperties");
    openEditProperties({ site: W.SITE_NOW, row: W.rowAt(at), lib, dictBy: new Map(), host, heldByMe: held, asked: W.asked(at, held), publishes: facing, readerFacingStage: true, onDone: () => void done++ } as never);
    await pass();
  };
  const type = (internal: string, text: string) => {
    h.values.set(internal, { internal, kind: "text", text });
    h.changed();
  };

  it("writes only what the person changed, so another's change stands", async () => {
    W.world(approved(), { fields: { Notes: "old note", Area: "Bake" }, people: { Approvers: [KAT] } });
    await edit(w.versions[0]);
    type("Notes", "new note");
    await press("Save properties");
    expect(w.writes[0]).toEqual({ Notes: "new note" });
    expect(W.readers()?.label).toBe("3.0");
    expect(done).toBe(1);
  });
  it("does not publish a draft from an old row", async () => {
    W.world([...approved(), v("2.1", "In review", "unapproved", 3)], { fields: { Notes: "" } });
    await edit(w.versions[0]);
    type("Notes", "new note");
    await press("Save properties");
    expect(W.readers()?.content).toBe("approved text");
    expect(said()).toContain("It is now In review, version 2.1.");
  });
  it("one with no address stays in a list nobody touched, is named, and stops a change to it", async () => {
    W.world(approved(), { fields: { Notes: "a" }, people: { Approvers: [KAT, { title: "Sam Old", email: "" }] } });
    await edit(w.versions[0]);
    expect(host.textContent).toContain("Approvers: Sam Old has no e-mail address in SharePoint");
    h.values.set("Approvers", { internal: "Approvers", kind: "person", people: [] });
    h.changed();
    await press("Save properties");
    expect(w.calls).not.toContain("out");
    expect(said()).toContain("Sam Old");
    h.values.delete("Approvers");
    type("Notes", "b");
    await press("Save properties");
    expect(w.writes[0]).toEqual({ Notes: "b" });
  });
  it("a form whose values could not be read does not open on empty fields", async () => {
    W.world(approved(), { fields: { Notes: "a" }, refuse: new Map([["item", "503"]]) });
    await edit(w.versions[0]);
    expect(host.button("Save properties").disabled).toBe(true);
    expect(said()).toContain("Could not read the document's properties");
  });
  it("a write with no answer inside the person's own check-out: it may be there, and that is said", async () => {
    W.world([...approved(), v("2.1", "Draft", "x", 3)], { fields: { Notes: "a" }, silent: new Set(["write"]) });
    W.hold(W.ME);
    await edit(w.held!.copy, true);
    type("Notes", "b");
    await press("Save properties", 60_000);
    expect(w.held).not.toBeNull();
    expect(said()).toContain("may have been saved in your check-out");
  });
});

describe("Rename and Correct the date", () => {
  const free = (at: W.Version) => ({ host, site: W.SITE_NOW, row: W.rowAt(at), asked: W.asked(at), actor: "Ann Lee", publishes: facing, readerFacing: true, onDone: () => void done++ });
  it("a document that has moved on is not re-dated and published", async () => {
    W.world([...approved(), v("2.1", "In review", "unapproved", 3)]);
    const { openCorrectDate } = await import("../docs/controllerCmds");
    openCorrectDate({ ...free(w.versions[0]), label: "Effective date", effectiveInternal: "Eff", reviewInternal: "", presentYmd: "2026-01-01", months: 12 } as never);
    const [date] = host.querySelectorAll("input");
    date.value = "2026-02-01";
    const [reason] = host.querySelectorAll("textarea");
    reason.value = "typo";
    reason.fire("input");
    await press("Correct the date");
    expect(W.readers()?.content).toBe("approved text");
    expect(said()).toContain("It is now In review");
  });
  it("a rename with no answer is judged by the name the document has", async () => {
    W.world(approved());
    const { sp } = W;
    Object.assign(sp, { moveFileByPath: () => new Promise(() => undefined), fetchFileByUid: async () => ({ url: "", name: "Hoist.docx", error: "" }) });
    const { openRename } = await import("../docs/controllerCmds");
    openRename({ ...free(w.versions[0]), priorNames: { internal: "", singleLine: false } } as never);
    host.querySelectorAll("input")[0].value = "Hoist";
    const [reason] = host.querySelectorAll("textarea");
    reason.value = "clearer";
    reason.fire("input");
    await press("Rename", 60_000);
    expect(W.readers()?.label).toBe("3.0");
    expect(done).toBe(1);
  });
});

describe("Replace a person", () => {
  const doc = (at: W.Version, unmailed?: string[]) => ({ listId: "l1", itemId: 7, name: "Crane.docx", libName: "Standards", serverUrl: W.URL_, readerFacing: true, asked: W.asked(at), people: [{ role: "owner", col: "Owner", names: ["Kat Lee", ...(unmailed ?? [])], emails: ["kat@x.test"], unmailed }] });
  const replace = async (docs: unknown[]) => {
    const { openReplacePerson } = await import("../docs/roleReassign");
    openReplacePerson({ host, site: W.SITE_NOW, docs, from: "kat@x.test", onDone: () => undefined } as never);
    await pass();
    (globalThis as unknown as { pick: (p: unknown) => void }).pick({ mail: "bo@x.test", displayName: "Bo Ray" });
    await press("Replace");
  };
  it("leaves a document alone that has moved on since the scan", async () => {
    W.world([...approved(), v("2.1", "In review", "unapproved", 3)]);
    await replace([doc(w.versions[0])]);
    expect(W.readers()?.content).toBe("approved text");
    expect(w.writes).toEqual([]);
    expect(host.textContent).toContain("It is now In review, version 2.1. It was left alone.");
  });
  it("stops before the first document when SharePoint does not say what waits for approval", async () => {
    W.world(approved(), { refuse: new Map([["rules", "429 too many requests"]]) });
    await replace([doc(w.versions[0])]);
    expect(w.calls).not.toContain("out");
    expect(said()).toContain("so nothing was changed");
    w.refuse.clear();
    await press("Replace");
    expect(w.writes[0]).toEqual({ Owner: JSON.stringify([{ Key: "i:0#.f|membership|bo@x.test" }]) });
    expect(W.readers()?.label).toBe("3.0");
  });
  it("gives the check-out back where the write or the check-in is refused", async () => {
    for (const what of ["write", "in"]) {
      host = fakePage();
      W.world(approved(), { refuse: new Map([[what, "Access denied."]]) });
      await replace([doc(w.versions[0])]);
      expect([what, w.held]).toEqual([what, null]);
      expect(host.textContent).toContain("Access denied");
    }
  });
  it("does not drop somebody who has no address", async () => {
    W.world(approved());
    await replace([doc(w.versions[0], ["Sam Old"])]);
    expect(w.writes).toEqual([]);
    expect(host.textContent).toContain("Owner: Sam Old has no e-mail address");
  });
});

describe("Change properties, over many documents", () => {
  const run = async (at: W.Version) => {
    h.fields = [field("Notes")];
    const { openBulkChange } = await import("../docs/bulkChange");
    openBulkChange({
      host, site: W.SITE_NOW, actor: "Ann Lee", libs: [lib], dictBy: new Map([["Notes", { internal: "Notes", label: "Notes", role: "", termSetId: "" }]]),
      gather: async () => ({ rows: [{ row: W.rowAt(at), lib }], capped: false, error: "" }),
      stageOf: () => W.stageOfTerm("", at.status), stageOfTerm: W.stageOfTerm, isMine: () => false, siteOf: () => "none", importanceInternal: "", cadence: {},
      datesOf: () => ({ effective: "", review: "", cadence: "", org: "", status: "Status" }), offeredFor: () => null, onDone: () => void done++,
    } as never);
    await pass();
    const [prop] = host.querySelectorAll(".app-bulk-prop");
    prop.value = "Notes";
    prop.fire("change");
    h.values.set("Notes", { internal: "Notes", kind: "text", text: "new" });
    const [reason] = host.querySelectorAll(".app-bulk-reason");
    reason.value = "tidy";
    reason.fire("input");
    await press("Preview");
    host.all().find((e) => e.tagName === "button" && /^Change|^Run/.test(e.textContent) && e.style.display !== "none")!.click();
    await pass();
  };
  it("leaves alone a document that has moved on since the preview", async () => {
    W.world([...approved(), v("2.1", "Draft", "unapproved", 3)]);
    await run(w.versions[0]);
    expect(W.readers()?.content).toBe("approved text");
    expect(host.textContent).toContain("It is now Draft, version 2.1. It was left alone.");
  });
  it("does not start where it cannot tell what waits for approval", async () => {
    W.world(approved(), { refuse: new Map([["rules", "no"]]) });
    await run(w.versions[0]);
    expect(w.calls).not.toContain("out");
    expect(said()).toContain("so nothing was changed");
  });
  it("changes and publishes one that is as it was", async () => {
    W.world(approved());
    await run(w.versions[0]);
    expect(W.readers()?.label).toBe("3.0");
    expect(host.textContent).toContain("Changed ✓");
  });
});

describe("the rules", () => {
  it("a field is touched only when its value is another", () => {
    const text = (t: string) => ({ internal: "a", kind: "text" as const, text: t });
    expect(touchedField(text("a\nb"), { text: "a\r\nb " })).toBe(false);
    expect(touchedField(text(""), undefined)).toBe(false);
    expect(touchedField(text("b"), { text: "a" })).toBe(true);
    const term = (termId: string) => ({ internal: "a", kind: "taxonomy" as const, termId, label: "x" });
    // the label read from the item is a number: only the id counts
    expect(touchedField(term("T-1"), { term: { termId: "t-1" }, terms: [{ termId: "t-1" }] })).toBe(false);
    expect(touchedField(term("t-2"), { term: { termId: "t-1" } })).toBe(true);
    const tags = (ids: string[]) => ({ internal: "a", kind: "taxonomy" as const, multi: true, terms: ids.map((termId) => ({ termId, label: "" })) });
    expect(touchedField(tags(["b", "a"]), { terms: [{ termId: "a" }, { termId: "b" }] })).toBe(false);
    expect(touchedField(tags([]), { terms: [{ termId: "a" }] })).toBe(true);
    const people = (list: string[]) => ({ internal: "a", kind: "person" as const, people: list.map((email) => ({ email, name: "" })) });
    expect(touchedField(people(["A@x"]), { people: [{ email: "a@x" }] })).toBe(false);
    expect(touchedField(people(["a@x", "b@x"]), { people: [{ email: "a@x" }] })).toBe(true);
  });
  it("a check-out alone moves the number and is no change; the same number held by nobody any more is", () => {
    const live = { stage: "draft" as const, status: "Draft", version: "3.2", held: true, holder: "Ann", name: "", serverUrl: "", lastByMe: true };
    expect(compareLive({ stage: "draft", version: "3.1", held: false }, live)).toBe("same");
    expect(compareLive({ stage: "draft", version: "3.1", held: false }, { ...live, held: false })).toBe("look");
    expect(compareLive({ stage: "draft", version: "3.2", held: true }, { ...live, held: false, holder: "" })).toBe("changed");
    expect(compareLive({ stage: "approved", version: "3.2", held: true }, live)).toBe("changed");
    // a list that shows no status, or no version, is not a change
    expect(compareLive({ stage: null, version: "3.2", held: true }, live)).toBe("same");
    expect(compareLive({ stage: "draft", version: "", held: true }, live)).toBe("same");
  });
  it("the last change by somebody of the same name is not the person's own", () => {
    const since = [{ label: "3.2", comment: "", author: "Ann Lee" }, { label: "3.1", comment: "", author: "Kat" }];
    expect(quietSince(since, "3.1", { name: "Ann Lee", lastByMe: true })).toBe(true);
    expect(quietSince(since, "3.1", { name: "Ann Lee", lastByMe: false })).toBe(false);
    expect(quietSince(since, "2.0", { name: "Ann Lee", lastByMe: true })).toBe(false);
  });
  it("a cancel skips what was published by mistake as a draft", () => {
    const s = (label: string, modStatus: number, stage: "approved" | "draft" | null, current = false) => ({ label, modStatus, stage, current });
    expect(cancelPlan([s("3.0", 0, "draft", true), s("2.0", 0, "approved")], true, false)).toEqual({ kind: "restore", label: "2.0" });
    expect(cancelPlan([s("2.1", 3, null, true), s("2.0", 0, null)], true, true)).toEqual({ kind: "nothing", label: "2.0" });
    expect(cancelPlan([s("2.0", 0, null, true)], false, false)).toEqual({ kind: "none" });
    // an old term the site no longer maps: content approval still says it
    expect(cancelPlan([s("2.1", 3, "draft", true), { ...s("2.0", 0, null), stage: "" }], true, false)).toEqual({ kind: "restore", label: "2.0" });
  });
  it("a row says who came without an address", () => {
    const row = parseRenderPage({ Row: [{ ID: "1", FileLeafRef: "a.docx", FSObjType: "0", Approvers: [{ id: "3", title: "Kat Lee", email: "kat@x.test" }, { id: "4", title: "Sam Old", email: "" }], Tags: [{ Label: "Crane", TermID: "t1" }] }] }, "l1").rows[0];
    expect(row.values["Approvers#nomail"]).toBe("Sam Old");
    expect(Object.keys(row.values).filter((k) => k.endsWith("#nomail"))).toEqual(["Approvers#nomail"]);
  });
});
