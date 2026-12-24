// Work a person made is saved, or they are told (2026-12-25).
import { describe, expect, it } from "vitest";
import { lastWins } from "../saver";
import { unsavedWords } from "../prompts";
import registry from "../cardRegistry.ts?raw";
import editor from "../screens/cardEditor.ts?raw";
import hubScreen from "../screens/hub.ts?raw";
import hub from "../../../controls/LeanHub/editor.ts?raw";
import hubCss from "../../../controls/LeanHub/styles.ts?raw";
import map from "../../../controls/ProcessMap/editor.ts?raw";
import cards from "../store/cards.ts?raw";
import docs from "../docs/docsScreen.ts?raw";

describe("one save of a card at a time, the newest always the last", () => {
  it("what is asked for while one travels waits, and only the last of it is written", async () => {
    const wrote: number[] = [];
    let free: () => void = () => undefined;
    const w = lastWins(async (v: number) => {
      if (v === 1) await new Promise<void>((r) => (free = r));
      wrote.push(v);
    });
    const all = [w.put(1), w.put(2), w.put(3)];
    free();
    await Promise.all(all);
    expect(wrote).toEqual([1, 3]);
  });
  it("a value that fails is kept for a retry, and a newer one takes its place", async () => {
    const wrote: number[] = [];
    let down = true;
    const w = lastWins(async (v: number) => {
      if (down) throw new Error("down");
      wrote.push(v);
    });
    await expect(w.put(1)).rejects.toThrow("down");
    await expect(w.put(2)).rejects.toThrow("down");
    down = false;
    await w.retry();
    await w.retry();
    expect(wrote).toEqual([2]);
  });
});

describe("what was not saved is named", () => {
  it("in one line, each thing once", () => {
    expect(unsavedWords(["“SQDPC”"])).toBe("“SQDPC”");
    expect(unsavedWords(["“A”", "“B”", "“A”"])).toBe("“A” and “B”");
    expect(unsavedWords(["“A”", "“B”", "“C”", "“D”"])).toBe("“A”, “B” and 2 more");
  });
  it("a refused card save is an error, and every save made by editing is watched", () => {
    expect(cards.slice(cards.indexOf("export async function saveCard("), cards.indexOf("export async function stampArchiveSvg("))).toContain("if (result.success === false)");
    expect(editor).toContain("void guardSave(`card|${rowGuid}`");
    expect(editor).toContain("await guardSave(`actions|${instanceKey}`");
    expect(hubScreen).toContain("void guardSave(`action|");
    // no mark or reading is written with its failure left in the console
    expect(registry).not.toMatch(/void applySeries\(/);
    expect(registry.match(/saveReadings\(/g)!.length).toBeGreaterThanOrEqual(6);
  });
  it("an open card sends only what changed; the hub sends the one action touched", () => {
    expect(editor).toContain("upsertActions(latestSet, sourceBoardId, { onlyChanged: true })");
    expect(hub).not.toContain("this.cb.onActions(this.actions");
  });
});

describe("a card that is left is shut down", () => {
  // the mounters whose editor has a destroy() must call it: a process map
  // went on hearing Delete, and removed a shape from a card nobody saw
  const parts = registry.split(/\n {2}(\w+): \(opts\) => \{/);
  const bodies = Object.fromEntries(Array.from({ length: (parts.length - 1) / 2 }, (_, k) => [parts[k * 2 + 1], parts[k * 2 + 2]]));
  const made = Object.entries(bodies).filter(([, b]) => /const \w+ = new \w+\(opts\.host/.test(b));
  it("finds the mounters (guards the parser)", () => {
    expect(made.length).toBeGreaterThan(20);
    expect(bodies).toHaveProperty("ProcessMap");
  });
  for (const [name, body] of made) {
    it(name, () => {
      const v = /const (\w+) = new \w+\(opts\.host/.exec(body)![1];
      expect(body.includes(`return shutDown(opts, ${v});`) || body.includes(`${v}.destroy();`)).toBe(true);
    });
  }
  it("the process map does nothing for a key once it has left the page, or while someone types", () => {
    const key = map.slice(map.indexOf("private handleKey("), map.indexOf("this.deleteSelection();", map.indexOf("private handleKey(")));
    expect(key).toContain("if (!this.root.isConnected) return;");
    expect(key).toContain("isContentEditable === true");
  });
});

describe("the hub's rows keep their height", () => {
  it("nothing in the list shrinks", () => {
    expect(hubCss).toContain(".ltk-lh-actions > * { flex-shrink: 0; }");
  });
});

describe("“Show only approved” is one rule on every road rows arrive by", () => {
  const between = (a: string, b: string) => docs.slice(docs.indexOf(a), docs.indexOf(b, docs.indexOf(a)));
  it("the export: the rule, the fields it reads, and a refusal that is said", () => {
    const x = between("const refused: string[] = [];", "exporting = false;");
    expect(x).toContain("for (const r of applyNonCurrent(page.rows))");
    expect(x).toContain("...nonCurrentFields(carried)");
    expect(x).toContain('if (page.error !== "") refused.push(');
    expect(docs).toContain("INCOMPLETE: SharePoint did not return all of");
  });
  it("the bulk change's set", () => {
    const x = between("onCount: (n: number) => void\n    ): Promise<{ rows: { row: DocRow; lib: DocLibrary }[]", "return { rows, capped: false, error: \"\" };");
    expect(x).toContain("for (const r of applyNonCurrent(page.rows))");
    expect(x).toContain("...nonCurrentFields(carried)");
  });
  it("a row read again: the draft of a revision stays in the list", () => {
    expect(docs).toContain('lib?.libType === "standard" && stage !== "" && applyNonCurrent([row]).length === 0');
    expect(docs).not.toContain('stage !== "" && stage !== "approved" && list !== null');
    expect(docs).toContain("fields.push(VERSION_FIELD);");
  });
});
