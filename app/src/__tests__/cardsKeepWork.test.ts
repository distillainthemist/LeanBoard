// Work on a card is not lost by the card (independent review, 2026-12-31):
// an edit made while a colleague's arrives, rows and cells the settings no
// longer place, words too long to keep, and a field that takes another's.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { box, button, fakePage } from "./fakeDom";
await vi.hoisted(async () => (await import("./fakeDom")).fakePage());
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "u1", name: "One" }) }));
import { FishboneEditor } from "../../../controls/Fishbone/editor";
import { CaptureEditor } from "../../../controls/CaptureCard/editor";
import { CanvasEditor } from "../../../controls/CanvasCard/editor";
import { canvasFieldsEditor } from "../../../controls/CardSettings/canvasFields";
import { CaptureColumn, CaptureRow, parseColumns, parseRows } from "../../../controls/CaptureCard/types";
import { CaptureListEditor } from "../../../controls/CaptureList/editor";
import type { ListEntry } from "../../../controls/CaptureList/types";
import { RollupEditor } from "../../../controls/CaptureRollup/editor";
import type { FishboneModel } from "../../../controls/Fishbone/model";
import { elementActions } from "../cardRegistry";
import { newAction } from "../../../shared/schema/actions";
import { HELD_OPEN, personIsBusy } from "../keepFresh";

beforeEach(() => fakePage());

const el = (x: unknown) => x as HTMLDivElement;

describe("a Fishbone's cause, open while the card is shown afresh", () => {
  const model = (first = "cause 1"): FishboneModel => ({
    problem: "p",
    categories: ["People"],
    causes: [first, "cause 2"].map((text, i) => ({ id: `k${i + 1}`, category: "People", text, votes: 0, status: "Hypothesis" as const })),
  });
  const open = () => {
    const host = box();
    let saved: FishboneModel | null = null;
    const ed = new FishboneEditor(el(host), { onChange: (m) => (saved = m) });
    ed.setModel(model());
    host.querySelectorAll(".fb-ol-cause")[0].click();
    const ta = host.querySelector("textarea")!;
    ta.value = "the words I typed";
    return { host, ed, saved: () => saved! };
  };

  it("holds the card as it is, wherever the cursor stands", () => {
    const { host } = open();
    button(host, /Confirmed/).focus();
    expect(personIsBusy(host as unknown as Node)).toBe(true);
  });
  it("saves to the cause the card holds now", () => {
    const { host, ed, saved } = open();
    ed.setModel(model()); // the same causes, read again
    button(host, /Confirmed/).click();
    button(host, "Save").click();
    expect(saved().causes.map((c) => [c.text, c.status])).toEqual([["the words I typed", "Confirmed"], ["cause 2", "Hypothesis"]]);
  });
  it("keeps the words where somebody has deleted the cause meanwhile", () => {
    const { host, ed, saved } = open();
    ed.setModel({ ...model(), causes: model().causes.slice(1) });
    button(host, "Save").click();
    expect(saved().causes.map((c) => [c.id, c.text])).toEqual([["k2", "cause 2"], ["k1", "the words I typed"]]);
  });
});

describe("a Read only Fishbone", () => {
  it("leaves the tag to the card's own bar, where it covered ＋ Action", () => {
    const host = box();
    const ed = new FishboneEditor(el(host), { onChange: () => undefined });
    ed.setReadOnly(true);
    expect(host.textContent).not.toMatch(/read.only/i);
  });
});

describe("the actions on a Fishbone's cause or a map's shape", () => {
  it("are the open card's own list, so each road sees what the other raised", () => {
    const list = [newAction({ source: "fishbone", sourceId: "k1" })];
    const sent: number[] = [];
    const mgr = elementActions({ actions: list, onActions: (a: unknown[]) => sent.push(a.length), instanceKey: "b:c", theme: { legend: [] }, people: [], readOnly: false, settings: {} } as never, "fishbone", el(box()), () => undefined);
    list.push(newAction({ source: "fishbone", sourceId: "k1" })); // from the title bar, or taken in
    expect(mgr.badge("k1")).toBe(2);
    mgr.cancel("k1");
    expect(sent).toEqual([2]);
    expect(list.every((a) => a.status === "cancelled")).toBe(true);
  });
});

describe("what an editor lays over its card", () => {
  const sources = import.meta.glob(["../../../controls/*/*.ts", "../../../shared/ui/*.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
  it("is known to the live update, which waits for it", () => {
    const drawn = Object.entries(sources).flatMap(([path, src]) =>
      [...src.matchAll(/(?:className = |classList\.add\(|el\("[a-z]+", )"([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter((c) => /(^|-)(overlay|scrim|modal)$/.test(c)).map((c) => `${path.split("/").slice(-2).join("/")}: ${c}`)
    );
    expect(drawn.length).toBeGreaterThan(0); // the scan finds something
    expect(drawn.filter((d) => !HELD_OPEN.includes(`.${d.split(": ")[1]}`))).toEqual([]);
  });
});

const envelope = (rows: CaptureRow[]) => ({ schema: "ltk/capture@1", meta: { title: "", updated: "" }, data: { rows } });
const free = (n: number): CaptureRow => ({ id: `row${n}`, rowKey: "", cells: { what: `entry ${n}` } });
const cols = (...c: object[]) => parseColumns(JSON.stringify(c));
const WHAT = { key: "what", label: "What" };

describe("the rows of a Capture card when its Rows setting changes", () => {
  const card = (rows: CaptureRow[], rowsSetting: string) => {
    const host = box();
    let saved = rows;
    const ed = new CaptureEditor(el(host), { onChange: (e) => (saved = e.data.rows) });
    const set = (raw: string) => {
      const r = parseRows(raw);
      ed.setConfig(cols(WHAT), r.headers, r.titled);
    };
    set(rowsSetting);
    ed.setEnvelope(envelope(rows));
    const drawn = () => host.querySelectorAll("tbody tr").map((tr) => tr.textContent);
    const edit = (n: number, words: string) => {
      host.querySelectorAll("tbody tr")[n].click();
      host.querySelector(".ltk-dialog input")!.value = words;
      button(host.querySelector(".ltk-dialog")!, "Save").click();
    };
    return { set, drawn, edit, saved: () => saved };
  };

  it("keeps free rows out of sight under a fixed count, and shows them again", () => {
    const c = card([free(1), free(2), free(3)], "2");
    expect(c.drawn()).toEqual(["—", "—"]);
    c.edit(0, "x");
    expect(c.saved().map((r) => r.cells.what)).toEqual(["x", undefined, "entry 1", "entry 2", "entry 3"]);
    expect(c.drawn()).toEqual(["x", "—"]);
    c.set("");
    // the row filled in while the count was fixed, and the free ones
    expect(c.drawn()).toEqual(["x", "entry 1", "entry 2", "entry 3"]);
  });
  it("keeps a title's row while the title is away", () => {
    const c = card([{ id: "a", rowKey: "Bay 1", cells: { what: "one" } }, { id: "b", rowKey: "Bay 2", cells: { what: "two" } }], '["Bay 1"]');
    c.edit(0, "one again");
    c.set('["Bay 2","Bay 1"]');
    expect(c.drawn()).toEqual(["Bay 2two", "Bay 1one again"]);
  });
});

describe("a roll-up of a card that keeps rows out of sight", () => {
  it("lists the rows its source shows, and no others", async () => {
    const { Ben_ltkboardsService } = await import("../generated/services/Ben_ltkboardsService");
    const { Ben_ltkcarddatasService } = await import("../generated/services/Ben_ltkcarddatasService");
    const { loadRollupSources } = await import("../store/rollup");
    const settingsJSON = { board: { policy: "shared" }, config: { columnsJSON: [WHAT], rowsJSON: '["Bay 1"]' } };
    await Ben_ltkboardsService.create({ ben_boardid: "roll", ben_name: "Source", ben_manifestjson: JSON.stringify({ slots: [{ pos: 1, cardId: "c", cardType: "CaptureCard", settingsJSON }] }) } as never);
    await Ben_ltkcarddatasService.create({ ben_boardid: "roll", ben_cardid: "c", ben_outputjson: JSON.stringify(envelope([{ id: "a", rowKey: "Bay 1", cells: { what: "one" } }, free(1)])) } as never);
    const [got] = await loadRollupSources([{ boardId: "roll", cardId: "c" }], { mode: "current", n: 1 });
    expect(got.error).toBeUndefined();
    expect(got.docs[0].envelope.data.rows.map((r) => r.id)).toEqual(["a"]);
  });
});

describe("saving a row changes only what the person changed", () => {
  const LIST = { key: "kind", label: "Kind", type: "list", options: ["Equipment", "People"] };
  const MULTI = { key: "tags", label: "Tags", type: "list", multi: true, options: ["a", "b"] };
  const NUM = { key: "n", label: "N", type: "number" };
  const COLS: CaptureColumn[] = cols(WHAT, LIST, MULTI, NUM);
  const cells = { what: "leek", kind: "Machine", tags: ["b", "gone", "a"], n: "12 kg", old: "a removed column's words" };
  const fix = (host: ReturnType<typeof box>) => {
    const dlg = host.querySelector(".ltk-dialog")!;
    expect(dlg.textContent).toContain("Machine"); // shown, though no longer offered
    dlg.querySelector("input")!.value = "leak";
    button(dlg, "Save").click();
  };

  it("on a Capture card", () => {
    const host = box();
    let saved: CaptureRow[] = [];
    const ed = new CaptureEditor(el(host), { onChange: (e) => (saved = e.data.rows) });
    ed.setConfig(COLS, [], true);
    ed.setEnvelope(envelope([{ id: "r", rowKey: "", cells: { ...cells } }]));
    host.querySelector("tbody tr")!.click();
    fix(host);
    expect(saved[0].cells).toEqual({ ...cells, what: "leak" });
  });
  it("and what is changed or emptied is", () => {
    const host = box();
    let saved: CaptureRow[] = [];
    const ed = new CaptureEditor(el(host), { onChange: (e) => (saved = e.data.rows) });
    ed.setConfig(COLS, [], true);
    ed.setEnvelope(envelope([{ id: "r", rowKey: "", cells: { ...cells } }]));
    host.querySelector("tbody tr")!.click();
    const dlg = host.querySelector(".ltk-dialog")!;
    const tick = (label: string) => dlg.querySelectorAll("label").find((l) => l.textContent === label)!.querySelector("input")!.click();
    dlg.querySelector("input")!.value = "";
    tick("People"); // one choice: the old one goes
    tick("gone");
    button(dlg, "Save").click();
    expect(saved[0].cells).toEqual({ kind: "People", tags: ["a", "b"], n: "12 kg", old: cells.old });
  });
  it("on a Capture list, where a cell can be emptied too", () => {
    const host = box();
    let saved: ListEntry | null = null;
    const ed = new CaptureListEditor(el(host), { onAdd: () => undefined, onEdit: (e) => (saved = e), onDelete: () => undefined, onNeedAll: () => undefined });
    ed.setColumns(COLS);
    ed.setEntries([{ id: "e", added: "2026-12-31", cells: { ...cells } }], true);
    host.querySelectorAll("tbody tr").find((r) => r.textContent.includes("leek"))!.click();
    host.querySelector(".ltk-dialog input")!.value = "";
    button(host.querySelector(".ltk-dialog")!, "Save").click();
    const { what: _gone, ...rest } = cells;
    expect(saved!.cells).toEqual(rest);
  });
  it("in a Canvas's small table, and a multi choice on it", () => {
    const host = box();
    let values: Record<string, unknown> = {};
    const ed = new CanvasEditor(el(host), { onChange: (e) => (values = e.data.values) });
    const f = (id: string, type: string, more: object) => ({ id, type, label: id, w: 1, h: 1, hint: "", required: false, options: [], columns: [], bound: "", ...more });
    ed.setConfig({ cols: 1, fields: [f("t", "minitable", { columns: COLS }), f("m", "multichoice", { options: COLS[2].options })] } as never);
    ed.setEnvelope({ schema: "ltk/canvas@1", meta: { title: "", updated: "" }, data: { values: { t: [{ id: "r", rowKey: "", cells: { ...cells } }], m: ["gone", "a"] } } });
    host.querySelector("tbody tr")!.click();
    fix(host);
    expect((values.t as CaptureRow[])[0].cells).toEqual({ ...cells, what: "leak" });
    host.querySelectorAll(".ltk-cv-value")[1].click();
    const dlg = host.querySelector(".ltk-dialog")!;
    dlg.querySelectorAll("label").find((l) => l.textContent === "b")!.querySelector("input")!.click();
    button(dlg, "Save").click();
    expect([...(values.m as string[])].sort()).toEqual(["a", "b", "gone"]);
  });
  it("in a roll-up's full edit, over the row as it stands", async () => {
    const host = box();
    let write: ((r: CaptureRow) => void) | null = null;
    const ed = new RollupEditor(el(host), { onWriteBack: async (_ref, m) => ((write = m), "ok"), onRefresh: () => undefined });
    const row = { id: "r", rowKey: "", cells: { ...cells } };
    const source = { boardId: "b", cardId: "c", boardName: "B", when: "" };
    ed.setState({
      names: ["What"], showWhen: false, anyFlag: false, writeMode: "full", flaggedOnly: false, configured: true, loading: false,
      sources: [{ boardId: "b", cardId: "c", boardName: "B", cardTitle: "C", columns: COLS, docs: [] }],
      rows: [{ source, ref: { docRowGuid: "g", rowId: "r" }, row, columns: [COLS[0]], flagKey: "", flagged: false }],
    } as never);
    host.querySelector("tbody tr")!.click();
    fix(host);
    const now = { ...row, cells: { ...cells, kind: "People" } }; // a colleague's change since
    write!(now);
    expect(now.cells).toEqual({ ...cells, kind: "People", what: "leak" });
  });
  it("keeps a dependent choice until the choice it hangs on is changed", () => {
    const P = { key: "p", label: "P", type: "list", options: ["Plant", "Office"] };
    const D = { key: "d", label: "D", type: "list", parent: "p", options: [{ value: "Pump", when: "Plant" }, { value: "Desk", when: "Office" }] };
    const edit = (cells: CaptureRow["cells"], press: string) => {
      const host = box();
      let saved: CaptureRow[] = [];
      const ed = new CaptureEditor(el(host), { onChange: (e) => (saved = e.data.rows) });
      ed.setConfig(cols(P, D), [], true);
      ed.setEnvelope(envelope([{ id: "r", rowKey: "", cells }]));
      host.querySelector("tbody tr")!.click();
      const dlg = host.querySelector(".ltk-dialog")!;
      if (press !== "") dlg.querySelectorAll("label").find((l) => l.textContent === press)!.querySelector("input")!.click();
      button(dlg, "Save").click();
      return saved[0].cells;
    };
    // "Works" was reworded "Plant" and nothing here was touched
    expect(edit({ p: "Works", d: "Pump" }, "")).toEqual({ p: "Works", d: "Pump" });
    expect(edit({ p: "Plant", d: "Pump" }, "Office")).toEqual({ p: "Office" });
  });
});

describe("rich text too long to keep", () => {
  const LONG = `<p>${"word ".repeat(4100)}</p>`; // 20,507 characters
  it("stays on the Canvas with what it is over, until it fits", async () => {
    vi.useFakeTimers();
    const host = box();
    let saved: string | null = null;
    const ed = new CanvasEditor(el(host), { onChange: (e) => (saved = e.data.values.r as string) });
    ed.setConfig({ cols: 1, fields: [{ id: "r", type: "richtext", label: "Scope", w: 1, h: 3, hint: "", required: false, options: [], columns: [], bound: "" }] });
    host.querySelector(".ltk-cv-value")!.click();
    const s = host.querySelector(".ltk-cv-richedit")!;
    const leave = () => {
      host.focus();
      s.fire("focusout");
      vi.runAllTimers();
    };
    s.innerHTML = LONG;
    leave();
    expect(saved).toBeNull();
    expect(host.querySelector(".ltk-cv-richedit")).toBe(s);
    expect(host.textContent).toContain("507 characters too long");
    expect(personIsBusy(host as unknown as Node)).toBe(true); // nothing is drawn over it
    s.innerHTML = "<p>short</p>";
    leave();
    expect(saved).toBe("<p>short</p>");
    vi.useRealTimers();
  });
  it("is not saved from an initiative's form either", async () => {
    const { fieldTooLong } = await import("../improvement/fieldCodec");
    expect(fieldTooLong("richtext", LONG)).toBe(507);
    expect(fieldTooLong("richtext", "<p>short</p>")).toBe(0);
    expect(fieldTooLong("longtext", LONG)).toBe(0);
  });
});

describe("a field added to a Canvas's layout", () => {
  const field = (n: number, label: string) => ({ id: `field_${n}`, type: "text" as const, label, w: 1, h: 1, hint: "", required: false, options: [], columns: [], bound: "" });
  const values = { field_1: "a", field_3: "the removed Budget field's words", budget: "and an older one's" };
  it("on the canvas never takes an id a kept value may have", () => {
    const host = box();
    let ids: string[] = [];
    const ed = new CanvasEditor(el(host), { onChange: () => undefined, onLayoutChange: (c) => (ids = c.fields.map((f) => f.id)) });
    ed.setConfig({ cols: 1, fields: [field(1, "Aim"), field(2, "Scope")] });
    ed.setEnvelope({ schema: "ltk/canvas@1", meta: { title: "", updated: "" }, data: { values } });
    ed.setDesignMode(true);
    button(host, /Add field/).click();
    button(host, /Add field/).click();
    expect(new Set(ids).size).toBe(4);
    expect(ids.filter((id) => id in values)).toEqual(["field_1"]);
  });
  it("in the settings neither, whatever it is then called", () => {
    let draft: unknown = { cols: 1, fields: [{ id: "field_1", label: "Aim" }] };
    const host = box();
    host.appendChild(canvasFieldsEditor({ key: "canvasJSON", label: "Fields", kind: "canvasFields" }, () => draft, (v) => (draft = v), { readOnly: false, onChanged: () => undefined } as never) as never);
    button(host, /Add field/).click();
    const label = host.querySelectorAll(".ltk-cs-col-label")[1];
    label.value = "Budget";
    label.fire("input");
    const added = (draft as { fields: { id: string; label: string }[] }).fields[1];
    expect(added.label).toBe("Budget");
    expect(added.id).not.toBe("");
    expect(added.id in values).toBe(false);
  });
});
