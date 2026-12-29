// The app put away: what waits on a delay is written now (2026-12-29),
// and one edit of a card is one save, with its own picture.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnapshotScheduler } from "../../../shared/export/png";
import { appLeaving, onLeaving } from "../../../shared/ui/leaving";
import { saver } from "../saver";
import saverSrc from "../saver.ts?raw";
import cardEditorSrc from "../screens/cardEditor.ts?raw";
import gridSrc from "../improvement/vdt/grid.ts?raw";
import embedSrc from "../../../controls/EmbedCard/editor.ts?raw";

describe("one edit, one save", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("carries the picture that was still waiting, and is not made twice", () => {
    const saves: [string, string][] = [];
    const s = saver({ onSave: (json, svg) => saves.push([json, svg]) });
    let picture = "<svg>1</svg>";
    const snaps = new SnapshotScheduler(() => s.onSnapshot(picture));
    for (const n of [1, 2]) {
      picture = `<svg>${n}</svg>`;
      s.save(`doc-${n}`); // as an editor does: the change, then the picture
      snaps.schedule();
      vi.advanceTimersByTime(3000);
    }
    expect(saves).toEqual([["doc-1", "<svg>1</svg>"], ["doc-2", "<svg>2</svg>"]]);
  });
});

describe("the app put away", () => {
  it("writes a card's waiting edit at once, and only once", () => {
    const saves: string[] = [];
    const s = saver({ onSave: (json) => saves.push(json) });
    s.save("doc");
    appLeaving();
    appLeaving(); // hidden, then closed
    expect(saves).toEqual(["doc"]);
  });
  it("asks the newest first, goes on past one that fails, and forgets one that stopped", () => {
    const order: string[] = [];
    const stops = [onLeaving(() => order.push("card")), onLeaving(() => { throw new Error("no"); }), onLeaving(() => order.push("words"))];
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    appLeaving();
    expect(order).toEqual(["words", "card"]);
    stops.forEach((stop) => stop());
    appLeaving();
    expect(order).toHaveLength(2);
  });
  it("every save on a delay is on the list", () => {
    for (const source of [saverSrc, cardEditorSrc, gridSrc, embedSrc]) expect(source).toContain("onLeaving(");
  });
});
