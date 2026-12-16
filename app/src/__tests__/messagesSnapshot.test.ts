import { describe, expect, it } from "vitest";
import { messagesSnapshotSvg, pictureMark } from "../messages/messageSnapshot";

const colours = { good: "#2e8540", issue: "#a4262c", neutral: "#8a8478" };
const row = (over: Record<string, unknown> = {}) => ({ due: "22 Dec", line: "Site safety stand-down", signed: 3, owed: 9, late: false, starts: "", ...over });

describe("the Messages card's picture", () => {
  it("is one well-formed SVG that says its counts", () => {
    const svg = messagesSnapshotSvg({ org: "Weipa", count: 2, overdue: 1, waiting: 1, rows: [row(), row({ line: "Bake oven rebuild dates", late: true, signed: 0, owed: 4 })], colours });
    expect(svg.startsWith("<svg ")).toBe(true);
    expect(svg.endsWith("</svg>")).toBe(true);
    expect(svg).toContain("2 messages · 1 overdue · 1 not started");
    expect(svg).toContain("3 of 9");
    expect(svg).toContain("due 22 Dec · overdue");
  });
  it("escapes what people typed, so the file still parses", () => {
    const svg = messagesSnapshotSvg({ org: "R&D <lab>", count: 1, overdue: 0, waiting: 0, rows: [row({ line: 'Tanks < 5 & "sealed"' })], colours });
    expect(svg).toContain("R&amp;D &lt;lab&gt;");
    expect(svg).toContain("Tanks &lt; 5 &amp; &quot;sealed&quot;");
    expect(svg).not.toMatch(/<lab>|< 5/);
  });
  it("says so when there are none, and marks one not yet started", () => {
    expect(messagesSnapshotSvg({ org: "Red", count: 0, overdue: 0, waiting: 0, rows: [], colours })).toContain("No messages");
    expect(messagesSnapshotSvg({ org: "Red", count: 0, overdue: 0, waiting: 1, rows: [row({ starts: "28 Dec" })], colours })).toContain("starts 28 Dec · due 22 Dec");
  });
  it("holds six rows and says how many more", () => {
    const rows = Array.from({ length: 9 }, (_, i) => row({ line: `Message ${i + 1}` }));
    const svg = messagesSnapshotSvg({ org: "Weipa", count: 9, overdue: 0, waiting: 0, rows, colours });
    expect(svg).toContain("Message 6");
    expect(svg).not.toContain("Message 7");
    expect(svg).toContain("and 3 more");
  });
  it("has a mark that changes only when the picture does", () => {
    const a = messagesSnapshotSvg({ org: "Weipa", count: 1, overdue: 0, waiting: 0, rows: [row()], colours });
    const b = messagesSnapshotSvg({ org: "Weipa", count: 1, overdue: 0, waiting: 0, rows: [row({ signed: 4 })], colours });
    expect(pictureMark(a)).toBe(pictureMark(a));
    expect(pictureMark(a)).not.toBe(pictureMark(b));
  });
});
