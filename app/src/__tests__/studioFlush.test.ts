// The card studio (2026-12-31): a card hands over its document 400 ms after
// an edit, and Save, Escape and Cancel decided without waiting for it. An
// edit made just before one of them was dropped, and the studio said saved.
import { describe, expect, it } from "vitest";
import { onLeaving, appLeaving } from "../../../shared/ui/leaving";
import { saver } from "../saver";
import studio from "../screens/cardStudio.ts?raw";

const body = (from: string, to: string) => studio.slice(studio.indexOf(from), studio.indexOf(to, studio.indexOf(from)));

describe("the card studio takes the card's last edit first", () => {
  it("an edit still on its delay is handed over by the one list of what waits", () => {
    let doc = "";
    const s = saver({ onSave: (json) => (doc = json) });
    const off = onLeaving(() => s.save("typed")); // words still in a box
    appLeaving();
    expect(doc).toBe("typed");
    off();
  });
  it("before Save, Escape and Cancel, Duplicate, Archive, and a card drawn afresh", () => {
    expect(body("const takeEdits = ", "};")).toMatch(/blur\(\);[\s\S]*appLeaving\(\);/);
    const first = (from: string, to: string, then: string) => {
      const b = body(from, to);
      expect(b.indexOf("takeEdits()"), from).toBeGreaterThan(-1);
      expect(b.indexOf("takeEdits()"), from).toBeLessThan(b.indexOf(then));
    };
    first("const doSave = ", "const onKey", "applyDraft(");
    first("const tryCancel = ", "const doSave", "if (!dirty)");
    first('dup.addEventListener("click"', "headActions.appendChild(dup)", "if (dirty)");
    first("const mountCard = ", "const settingsEditor", "unmountCard()");
  });
});
