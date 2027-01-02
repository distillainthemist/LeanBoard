// Work that could still be lost (2027-01-02): words in a Canvas box when
// the card goes before the box has handed them over, words too long to
// keep, and a card archived with edits not saved.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { box, button, fakePage } from "./fakeDom";
await vi.hoisted(async () => (await import("./fakeDom")).fakePage());
import { CanvasEditor } from "../../../controls/CanvasCard/editor";
import { appLeaving } from "../../../shared/ui/leaving";
import { mayLeaveLongWords } from "../prompts";
import editor from "../screens/cardEditor.ts?raw";
import studio from "../screens/cardStudio.ts?raw";

beforeEach(() => fakePage());

const LONG = `<p>${"word ".repeat(4100)}</p>`; // 20,507 characters

const typing = (type: "richtext" | "longtext") => {
  const host = box();
  let saved: unknown = null;
  const ed = new CanvasEditor(host as unknown as HTMLDivElement, { onChange: (e) => (saved = e.data.values.r) });
  ed.setConfig({ cols: 1, fields: [{ id: "r", type, label: "Scope", w: 1, h: 3, hint: "", required: false, options: [], columns: [], bound: "" }] });
  host.querySelector(".ltk-cv-value")!.click();
  return { host, ed, saved: () => saved };
};

describe("a Canvas left while its words are still in the box", () => {
  it("rich text is handed over at once, not after the card has gone", () => {
    const t = typing("richtext");
    t.host.querySelector(".ltk-cv-richedit")!.innerHTML = "<p>typed</p>";
    appLeaving();
    t.ed.destroy();
    expect(t.saved()).toBe("<p>typed</p>");
  });
  it("so are plain words", () => {
    const t = typing("longtext");
    t.host.querySelector("textarea")!.value = "typed";
    appLeaving();
    t.ed.destroy();
    expect(t.saved()).toBe("typed");
  });
  it("words too long are not saved and stay in their box", () => {
    const t = typing("richtext");
    t.host.querySelector(".ltk-cv-richedit")!.innerHTML = LONG;
    appLeaving();
    expect(t.saved()).toBeNull();
    expect(t.host.textContent).toContain("507 characters too long");
  });
});

describe("words too long to keep, and the card is left", () => {
  const long = () => {
    const t = typing("richtext");
    const s = t.host.querySelector(".ltk-cv-richedit")!;
    s.innerHTML = LONG;
    s.fire("input");
    return { ...t, page: document.body as unknown as ReturnType<typeof box> };
  };
  it("nothing is asked where all of it fits", async () => {
    expect(await mayLeaveLongWords(typing("richtext").host as unknown as ParentNode)).toBe(true);
  });
  it("it is asked, and Cancel stays with the words", async () => {
    const { host, page } = long();
    const answer = mayLeaveLongWords(host as unknown as ParentNode);
    expect(page.textContent).toContain("507 characters too long");
    button(page, "Cancel").click();
    expect(await answer).toBe(false);
    expect(host.querySelector(".ltk-cv-richedit")).not.toBeNull();
  });
  it("or the person lets them go", async () => {
    const { host, page } = long();
    const answer = mayLeaveLongWords(host as unknown as ParentNode);
    button(page, "Leave without them").click();
    expect(await answer).toBe(true);
  });
  it("every way out of an open card asks", () => {
    const hop = editor.slice(editor.indexOf("const hop = "), editor.indexOf("const hop = ") + 500);
    expect(hop.indexOf("mayLeaveLongWords(")).toBeGreaterThan(-1);
    expect(hop.indexOf("mayLeaveLongWords(")).toBeLessThan(hop.indexOf("pushState("));
    expect(editor).toContain("setLeaveGuard(askFirst)");
    // and the router is told of the hop, or Back after one asks nobody
    expect(hop).toMatch(/pushState\([^\n]*\n\s*setHashShown\(\);/);
  });
});

describe("a card archived from its setup", () => {
  const from = (a: string, b: string) => studio.slice(studio.indexOf(a), studio.indexOf(b, studio.indexOf(a)));
  it("settles the edits not saved before it goes", () => {
    const press = from('archive.addEventListener("click"', "headActions.appendChild(archive)");
    const at = ["takeEdits()", "mayLeaveLongWords(", "promptUnsaved()", 'doSave("archived", opts.onArchive)', "await opts.onArchive!()"].map((w) => press.indexOf(w));
    expect(at.every((n) => n > -1)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
  it("is archived only once the save has landed", () => {
    const save = from("const doSave = ", "} catch");
    expect(save.indexOf("await last?.()")).toBeGreaterThan(save.indexOf("put({ outputJson: pendingDoc"));
    expect(save.indexOf("await last?.()")).toBeLessThan(save.indexOf("close(then)"));
  });
});
