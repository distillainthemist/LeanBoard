// Work on a card is not lost by the card (independent review, 2026-12-31):
// an edit made while a colleague's arrives, rows and cells the settings no
// longer place, words too long to keep, and a field that takes another's.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { box, button, fakePage } from "./fakeDom";
await vi.hoisted(async () => (await import("./fakeDom")).fakePage());
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "u1", name: "One" }) }));
import { FishboneEditor } from "../../../controls/Fishbone/editor";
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
