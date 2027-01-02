// Three faults of the independent review, mended 2027-01-02: a file whose
// status nobody knows was ingested as Approved; Done in Edit meeting went to
// Settings from a board too; the window closed on words too long to keep.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { box, fakePage } from "./fakeDom";
await vi.hoisted(async () => (await import("./fakeDom")).fakePage());
import { CanvasEditor } from "../../../controls/CanvasCard/editor";
import { effectiveValues } from "../docs/ingestionDraft";
import { landingStatus } from "../docs/ingestionModel";
import { afterEditMeeting, editMeetingHash } from "../screens/ritualScope";
import board from "../screens/board.ts?raw";
import ingestion from "../docs/ingestionScreen.ts?raw";
import wizard from "../screens/wizard.ts?raw";

beforeEach(() => fakePage());

const TERMS = [
  { id: "A1", label: "Approved" },
  { id: "O1", label: "Obsolete" },
  { id: "R1", label: "Draft ＆ review" },
];
const at = (status: string, id = "") => landingStatus({ st: status, "st#termid": id }, "st", TERMS);

describe("the status a file lands with", () => {
  it("blank lands as Approved, as before", () => {
    expect(at("")).toEqual({ term: null, unknown: "" });
  });
  it("one on the list is found by name, however its letters are kept", () => {
    expect(at("obsolete").term?.id).toBe("O1");
    expect(at("Draft & review").term?.id).toBe("R1");
  });
  it("or by its id, whatever the file still calls it", () => {
    expect(at("Withdrawn", "o1").term?.id).toBe("O1");
  });
  it("one that is not on the list is named, never taken for Approved", () => {
    expect(at("Retired", "gone")).toEqual({ term: null, unknown: "Retired" });
  });
  it("nor is a name two statuses have", () => {
    const two = [...TERMS, { id: "O2", label: "Obsolete" }];
    expect(landingStatus({ st: "Obsolete" }, "st", two).unknown).toBe("Obsolete");
    expect(landingStatus({ st: "Obsolete", "st#termid": "O2" }, "st", two).term?.id).toBe("O2");
  });
  it("a list that could not be read accuses no file", () => {
    expect(landingStatus({ st: "Retired" }, "st", []).unknown).toBe("");
  });
  it("another status chosen in the grid is judged at once, and so is a clear", () => {
    const saved = { st: "Retired", "st#termid": "gone" };
    const pick = (v: object) => effectiveValues(saved, new Map([["st", { internal: "st", kind: "taxonomy" as const, ...v }]]));
    expect(landingStatus(pick({ label: "Obsolete", termId: "O1" }), "st", TERMS).term?.id).toBe("O1");
    expect(landingStatus(pick({ clear: true }), "st", TERMS)).toEqual({ term: null, unknown: "" });
  });
  it("a file with one is not ready, so no run takes it", () => {
    expect(ingestion).toMatch(/const isReady = [^\n]*unknownStatus\(r\.values\) === ""/);
    expect(ingestion).not.toMatch(/\?\? approved\)/);
  });
});

describe("Edit meeting goes back to where it was opened", () => {
  const from = (hash: string, id = "b-1") => afterEditMeeting(id, editMeetingHash("b-1", hash).split("/")[3]);
  it("the board, with the meeting that was open", () => {
    expect(from("#/board/b-1")).toBe("#/board/b-1");
    expect(from("#/board/b-1/2027-01-02T07%3A30")).toBe("#/board/b-1/2027-01-02T07%3A30");
  });
  it("else the list of rituals", () => {
    expect(afterEditMeeting("b-1")).toBe("#/settings/boards");
    expect(afterEditMeeting("")).toBe("#/settings/boards");
  });
  it("never another board, nor an address typed by hand", () => {
    expect(from("#/board/b-10")).toBe("#/settings/boards");
    expect(from("https://elsewhere")).toBe("#/settings/boards");
    expect(afterEditMeeting("b-1", "%E0%A4%A")).toBe("#/settings/boards");
  });
  it("the board gives its address, and both ways out use it", () => {
    expect(board).toContain("editMeetingHash(board.boardId, window.location.hash)");
    expect(wizard).toContain("cancel.href = back;");
    expect(wizard).toContain("window.location.hash = back;");
  });
});

describe("the window closed on words too long to keep", () => {
  const closing = () => {
    const e = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  };
  const typed = (html: string) => {
    const host = box();
    const ed = new CanvasEditor(host as unknown as HTMLDivElement, { onChange: () => undefined });
    ed.setConfig({ cols: 1, fields: [{ id: "r", type: "richtext", label: "Scope", w: 1, h: 3, hint: "", required: false, options: [], columns: [], bound: "" }] });
    host.querySelector(".ltk-cv-value")!.click();
    const surface = host.querySelector(".ltk-cv-richedit")!;
    const say = (words: string) => {
      surface.innerHTML = words;
      surface.fire("input");
    };
    say(html);
    return { host, say };
  };
  const LONG = `<p>${"word ".repeat(4100)}</p>`;
  it("the browser is told to ask", () => {
    typed(LONG);
    expect(closing()).toBe(true);
  });
  it("not where the words fit, nor once they are shortened", () => {
    const t = typed("<p>short</p>");
    expect(closing()).toBe(false);
    t.say(LONG);
    t.say("<p>short</p>");
    expect(closing()).toBe(false);
  });
  it("nor after the card has gone", () => {
    const t = typed(LONG);
    t.host.remove();
    expect(closing()).toBe(false);
  });
});
