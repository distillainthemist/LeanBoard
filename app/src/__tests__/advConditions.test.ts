// The Advanced winning conditions card's rules
// (docs/advanced-conditions-plan-2026-12-21.md): the settings made safe,
// the days and shifts, the crew on shift, marks, field values and what a
// carried field shows.

import { describe, expect, it } from "vitest";
import {
  actionWords,
  addDaysIso,
  AdvConfig,
  AdvField,
  CellBook,
  cellShift,
  conditionsOf,
  conditionsToSpecific,
  conditionsToStandard,
  configAfterRenames,
  crewOn,
  dayEditable,
  dayRun,
  daysApart,
  decodeCell,
  encodeValue,
  fieldKey,
  fieldsOf,
  fieldsToSpecific,
  fieldWrite,
  grainOfPattern,
  groupTitle,
  isEmptyValue,
  lastSlot,
  longRunDays,
  markKey,
  MAX_CONDITIONS,
  mintId,
  nextState,
  openingSlot,
  parseAdvConfig,
  readField,
  RowRoster,
  rowTitle,
  runEndFor,
  slotWords,
  stepsByShift,
  stepSlot,
  tableMinWidth,
} from "../../../controls/AdvancedConditions/types";

const cond = (id: string, name: string) => ({ id, name, prompt: "" });
const field = (id: string, over: Partial<AdvField> = {}): AdvField => ({ id, type: "text", label: id, hint: "", options: [], lines: 3, carry: false, ...over });

const slide = (): AdvConfig =>
  parseAdvConfig({
    site: "Bell Bay",
    condMode: "specific",
    fieldMode: "standard",
    fields: [{ id: "top3", type: "lines", label: "Top 3 priorities", lines: 3 }],
    groups: [
      {
        id: "bake",
        department: "Carbon",
        area: "Bake",
        rows: [
          { id: "bks", kind: "pattern", pattern: "rp-1", grain: "shift", conditions: [cond("crew", "Crew strength"), cond("tools", "Tools available"), cond("cranes", "Cranes available")] },
          { id: "bkd", kind: "team", team: "Bake day crew", grain: "day", conditions: [cond("crew", "Crew strength")] },
        ],
      },
      { id: "maint", department: "Maintenance", area: "", rows: [] },
    ],
  });

describe("the settings, made safe", () => {
  it("anything unreadable is an empty card", () => {
    for (const raw of [undefined, null, "", "not json", "[]", 7]) {
      const cfg = parseAdvConfig(raw);
      expect(cfg.groups).toEqual([]);
      expect(cfg.condMode).toBe("standard");
    }
  });

  it("reads the slide's shape, from an object or from its text", () => {
    const cfg = slide();
    expect(cfg.groups.map((g) => groupTitle(g))).toEqual(["Bake", "Maintenance"]);
    expect(cfg.groups[0].rows.map((r) => r.id)).toEqual(["bks", "bkd"]);
    expect(parseAdvConfig(JSON.stringify(cfg))).toEqual(cfg);
  });

  it("a place with no row chosen is one row, one mark a day", () => {
    const rows = slide().groups[1].rows;
    expect(rows).toHaveLength(1);
    expect(rows[0].kind).toBe("whole");
    expect(rows[0].grain).toBe("day");
  });

  it("an id that is missing, malformed or used twice is replaced, and every row id is unlike the others", () => {
    const cfg = parseAdvConfig({
      groups: [
        { id: "g", rows: [{ id: "same", kind: "hand" }, { id: "same", kind: "hand" }, { id: "Not An Id", kind: "hand" }, { kind: "hand" }] },
        { id: "g", rows: [{ id: "same", kind: "hand" }] },
      ],
    });
    const rowIds = cfg.groups.flatMap((g) => g.rows.map((r) => r.id));
    expect(new Set(rowIds).size).toBe(5);
    expect(rowIds[0]).toBe("same");
    expect(new Set(cfg.groups.map((g) => g.id)).size).toBe(2);
    for (const id of rowIds) expect(id).toMatch(/^[a-z0-9]{1,12}$/);
  });

  it("a condition or a field with no name is dropped, and the limits hold", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ name: `C${i}` }));
    const cfg = parseAdvConfig({ conditions: [{ name: "  " }, ...many], fields: [{ label: "" }, { label: "Note", type: "nonsense", lines: 99 }] });
    expect(cfg.conditions).toHaveLength(MAX_CONDITIONS);
    expect(cfg.fields).toHaveLength(1);
    expect(cfg.fields[0].type).toBe("text");
    expect(cfg.fields[0].lines).toBe(6);
  });

  it("only a choice keeps options", () => {
    const cfg = parseAdvConfig({ fields: [{ label: "A", type: "choice", options: ["Yes", "No"] }, { label: "B", type: "text", options: ["x"] }] });
    expect(cfg.fields[0].options.map((o) => o.value)).toEqual(["Yes", "No"]);
    expect(cfg.fields[1].options).toEqual([]);
  });

  it("a minted id is unlike any taken", () => {
    const taken = new Set(["00000"]);
    let n = 0;
    // the first draw collides, the second does not
    const id = mintId(taken, () => (n++ === 0 ? 0 : 0.5));
    expect(id).not.toBe("00000");
    expect(taken.has(id)).toBe(true);
  });
});

describe("standard or specific", () => {
  it("a row is rated on the card's list, or on its own", () => {
    const cfg = slide();
    expect(conditionsOf(cfg, cfg.groups[0].rows[0]).map((c) => c.name)).toEqual(["Crew strength", "Tools available", "Cranes available"]);
    expect(conditionsOf(cfg, cfg.groups[0].rows[1]).map((c) => c.name)).toEqual(["Crew strength"]);
    expect(fieldsOf(cfg, cfg.groups[0].rows[1]).map((f) => f.label)).toEqual(["Top 3 priorities"]);
  });

  it("going specific copies the standard list with its ids, so what was captured still shows", () => {
    const std = parseAdvConfig({ conditions: [cond("a", "Staffing"), cond("b", "Equipment")], groups: [{ id: "g", rows: [{ id: "r1", kind: "hand" }, { id: "r2", kind: "hand", conditions: [cond("z", "Own")] }] }] });
    const spec = conditionsToSpecific(std);
    expect(spec.condMode).toBe("specific");
    expect(spec.groups[0].rows[0].conditions.map((c) => c.id)).toEqual(["a", "b"]);
    // a row that already had a list keeps it
    expect(spec.groups[0].rows[1].conditions.map((c) => c.id)).toEqual(["z"]);
    // and the copy is its own
    spec.groups[0].rows[0].conditions[0].name = "Changed";
    expect(std.conditions[0].name).toBe("Staffing");
  });

  it("going standard keeps the standard list, or takes the first row's where there is none", () => {
    const cfg = slide();
    expect(conditionsToStandard(cfg).conditions.map((c) => c.name)).toEqual(["Crew strength", "Tools available", "Cranes available"]);
    expect(conditionsToStandard({ ...cfg, conditions: [cond("s", "Standing")] }).conditions.map((c) => c.id)).toEqual(["s"]);
  });

  it("fields go specific the same way", () => {
    const spec = fieldsToSpecific(slide());
    expect(spec.fieldMode).toBe("specific");
    expect(spec.groups[0].rows[0].fields.map((f) => f.id)).toEqual(["top3"]);
  });
});

describe("names, and renames in Organisation", () => {
  it("a row is named by itself, by its team, or by its pattern", () => {
    const rows = slide().groups[0].rows;
    expect(rowTitle(rows[0], "Continuous")).toBe("Continuous");
    expect(rowTitle({ ...rows[0], name: "Shift" }, "Continuous")).toBe("Shift");
    expect(rowTitle(rows[1])).toBe("Bake day crew");
  });

  it("an area renamed moves its heading and carries its teams", () => {
    const cfg = slide();
    const after = configAfterRenames(cfg, [
      { kind: "area", site: "Bell Bay", department: "Carbon", area: "", oldName: "Bake", newName: "Baking" },
      { kind: "team", site: "Bell Bay", department: "Carbon", area: "Baking", oldName: "Bake day crew", newName: "Baking days" },
    ]);
    expect(after.groups[0].area).toBe("Baking");
    expect(after.groups[0].rows[1].team).toBe("Baking days");
    // ids, and so the history, are untouched
    expect(after.groups[0].rows.map((r) => r.id)).toEqual(["bks", "bkd"]);
  });

  it("a department renamed moves its own heading and its areas'", () => {
    const after = configAfterRenames(slide(), [{ kind: "dept", site: "Bell Bay", department: "", area: "", oldName: "Maintenance", newName: "Asset care" }]);
    expect(after.groups[1].department).toBe("Asset care");
    expect(after.groups[0].department).toBe("Carbon");
  });

  it("another site's rename, or none, returns the same object", () => {
    const cfg = slide();
    expect(configAfterRenames(cfg, [])).toBe(cfg);
    expect(configAfterRenames(cfg, [{ kind: "area", site: "Weipa", department: "Carbon", area: "", oldName: "Bake", newName: "X" }])).toBe(cfg);
  });
});

describe("days", () => {
  it("steps by calendar fields, month and year ends included", () => {
    expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysIso("2027-03-01", -1)).toBe("2027-02-28");
    expect(daysApart("2026-12-15", "2026-12-21")).toBe(6);
    expect(daysApart("2026-12-21", "2026-12-15")).toBe(-6);
  });

  it("a run of seven days has seven different days across a daylight-saving change", () => {
    // New Zealand's clocks go forward on 2026-09-27 and back on 2027-04-04:
    // a walk in milliseconds loses a day in the first (run under
    // TZ=Pacific/Auckland, as the repo's gates do)
    for (const end of ["2026-09-30", "2027-04-07"]) {
      const run = dayRun(end, 7);
      expect(run.map((d) => d.date)).toEqual([-6, -5, -4, -3, -2, -1, 0].map((n) => addDaysIso(end, n)));
      expect(new Set(run.map((d) => d.date)).size).toBe(7);
      expect(daysApart(run[0].date, run[6].date)).toBe(6);
    }
  });

  it("names a day", () => {
    const run = dayRun("2026-12-21", 7);
    expect(run[6]).toEqual({ date: "2026-12-21", weekday: "Mon", day: "21", title: "Mon 21 Dec" });
    expect(run[0].date).toBe("2026-12-15");
  });

  it("a mark may be changed within the seven days ending on the meeting's date", () => {
    expect(dayEditable("2026-12-21", "2026-12-21")).toBe(true);
    expect(dayEditable("2026-12-15", "2026-12-21")).toBe(true);
    expect(dayEditable("2026-12-14", "2026-12-21")).toBe(false);
    expect(dayEditable("2026-12-22", "2026-12-21")).toBe(false);
  });
});

describe("the chosen day and shift", () => {
  const last = lastSlot("2026-12-21", true);

  it("a card steps by shift once it has a row with a day and a night", () => {
    expect(stepsByShift(slide())).toBe(true);
    expect(stepsByShift(parseAdvConfig({ groups: [{ rows: [{ kind: "hand", grain: "day" }] }] }))).toBe(false);
  });

  it("steps day, night, next day, and back the same way", () => {
    expect(stepSlot({ date: "2026-12-20", shift: "D" }, 1, true, last)).toEqual({ date: "2026-12-20", shift: "N" });
    expect(stepSlot({ date: "2026-12-20", shift: "N" }, 1, true, last)).toEqual({ date: "2026-12-21", shift: "D" });
    expect(stepSlot({ date: "2026-12-21", shift: "D" }, -1, true, last)).toEqual({ date: "2026-12-20", shift: "N" });
    expect(stepSlot({ date: "2026-12-20", shift: "N" }, -1, true, last)).toEqual({ date: "2026-12-20", shift: "D" });
  });

  it("never steps past the night of the meeting's date", () => {
    expect(stepSlot({ date: "2026-12-21", shift: "D" }, 1, true, last)).toEqual({ date: "2026-12-21", shift: "N" });
    expect(stepSlot(last, 1, true, last)).toEqual(last);
  });

  it("a card with no night steps a day at a time and stops on the meeting's date", () => {
    const end = lastSlot("2026-12-21", false);
    expect(end).toEqual({ date: "2026-12-21", shift: "D" });
    expect(stepSlot({ date: "2026-12-20", shift: "D" }, 1, false, end)).toEqual(end);
    expect(stepSlot(end, 1, false, end)).toEqual(end);
    expect(stepSlot(end, -1, false, end)).toEqual({ date: "2026-12-20", shift: "D" });
  });

  it("the run of days follows the chosen day past either edge, never past the meeting's date", () => {
    // inside the run: it stays
    expect(runEndFor("2026-12-21", "2026-12-17", "2026-12-21")).toBe("2026-12-21");
    // past the left edge: the chosen day becomes the first of the run
    expect(runEndFor("2026-12-21", "2026-12-14", "2026-12-21")).toBe("2026-12-20");
    // coming forward past the right edge: the chosen day becomes the last
    expect(runEndFor("2026-12-10", "2026-12-11", "2026-12-21")).toBe("2026-12-11");
    expect(runEndFor("2026-12-21", "2026-12-25", "2026-12-21")).toBe("2026-12-21");
  });

  it("a day row keeps one entry a day, whichever shift the card is on", () => {
    expect(cellShift("day", { date: "2026-12-21", shift: "N" })).toBe("-");
    expect(cellShift("shift", { date: "2026-12-21", shift: "N" })).toBe("N");
  });

  it("opens on the shift the meeting falls in, by the roster's day start", () => {
    const at = (when: string, start = "06:00") => openingSlot(when, start, true, "2026-12-21");
    expect(at("2026-12-21T07:00:00")).toEqual({ date: "2026-12-21", shift: "D" });
    expect(at("2026-12-21T17:59:00")).toEqual({ date: "2026-12-21", shift: "D" });
    expect(at("2026-12-21T18:00:00")).toEqual({ date: "2026-12-21", shift: "N" });
    // before the day start: the night that began the day before
    expect(at("2026-12-21T05:30:00")).toEqual({ date: "2026-12-20", shift: "N" });
    expect(at("2026-12-21T06:30:00", "07:00")).toEqual({ date: "2026-12-20", shift: "N" });
  });

  it("opens on the day where there is no time, no night row, or no meeting", () => {
    expect(openingSlot("2026-12-21", "06:00", true, "2026-12-01")).toEqual({ date: "2026-12-21", shift: "D" });
    expect(openingSlot("2026-12-21T19:00:00", "06:00", false, "2026-12-01")).toEqual({ date: "2026-12-21", shift: "D" });
    expect(openingSlot("", "06:00", true, "2026-12-01")).toEqual({ date: "2026-12-01", shift: "D" });
    // an unreadable day start falls back to six o'clock
    expect(openingSlot("2026-12-21T19:00:00", "", true, "2026-12-01")).toEqual({ date: "2026-12-21", shift: "N" });
  });

  it("says a day and its shift in words", () => {
    expect(slotWords("2026-12-21", "N")).toBe("Mon 21 Dec, night");
    expect(slotWords("2026-12-21", "D")).toBe("Mon 21 Dec, day");
    expect(slotWords("2026-12-21", "-")).toBe("Mon 21 Dec");
  });
});

describe("the crew on shift", () => {
  // four places, two days, two nights, four off; A starts on the base date
  const roster: RowRoster = {
    name: "Continuous",
    pattern: "2D-2N-4O",
    baseDate: "2026-12-01",
    places: ["A", "B", "C", "D"],
    dayStart: "06:00",
    teams: { a: ["Bake A crew"], b: ["Bake B crew"] },
  };

  it("a pattern with a night has a day half and a night half; one without has a mark a day", () => {
    expect(grainOfPattern("2D-2N-4O")).toBe("shift");
    expect(grainOfPattern("4D-4O")).toBe("day");
    expect(grainOfPattern("")).toBe("day");
  });

  it("names the team on the place the roster puts on, by its own name", () => {
    expect(crewOn(roster, "2026-12-01", "D")).toBe("Bake A crew");
    // a day row asks for the day shift's crew
    expect(crewOn(roster, "2026-12-01", "-")).toBe("Bake A crew");
  });

  it("names the place where no team of this area holds it", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 8; i++) {
      seen.add(crewOn(roster, addDaysIso("2026-12-01", i), "D"));
      seen.add(crewOn(roster, addDaysIso("2026-12-01", i), "N"));
    }
    expect(seen.has("C") || seen.has("D")).toBe(true);
    expect(seen.has("")).toBe(false);
  });

  it("says nothing with no roster, or one that cannot be read", () => {
    expect(crewOn(undefined, "2026-12-01", "D")).toBe("");
    expect(crewOn({ ...roster, baseDate: "" }, "2026-12-01", "D")).toBe("");
    expect(crewOn({ ...roster, pattern: "nonsense" }, "2026-12-01", "D")).toBe("");
  });

  it("an action raised from a cell carries the area, the roster, the crew, the condition, the day and the shift", () => {
    expect(actionWords("Bake", "Shift", "Bake B crew", "Cranes available", "2026-12-21", "N")).toBe("Bake · Shift · Bake B crew · Cranes available · Mon 21 Dec, night");
    // a row made by hand names no crew; a team's row does not say its name twice
    expect(actionWords("Bake", "Nights", "", "Tools", "2026-12-21", "-")).toBe("Bake · Nights · Tools · Mon 21 Dec");
    expect(actionWords("Bake", "Bake day crew", "bake day crew", "Tools", "2026-12-21", "-")).toBe("Bake · Bake day crew · Tools · Mon 21 Dec");
    expect(actionWords("Maintenance", "", "", "Permits ready", "2026-12-21", "-")).toBe("Maintenance · Permits ready · Mon 21 Dec");
  });
});

describe("marks", () => {
  const codes = [{ code: "good" }, { code: "watch" }, { code: "issue" }];

  it("a tap goes unset, each state in order, unset", () => {
    expect(nextState(undefined, codes)).toBe("good");
    expect(nextState("good", codes)).toBe("watch");
    expect(nextState("watch", codes)).toBe("issue");
    expect(nextState("issue", codes)).toBeUndefined();
  });

  it("a state the card no longer has clears", () => {
    expect(nextState("retired", codes)).toBeUndefined();
  });

  it("keys a mark by its row and its condition, never by a name", () => {
    expect(markKey("bks", "cranes")).toBe("m|bks|cranes");
    expect(fieldKey("bks", "top3", false)).toBe("f|bks|top3");
    expect(fieldKey("bks", "top3", true)).toBe("c|bks|top3");
  });
});

describe("a field's value in the series", () => {
  it("round-trips every shape", () => {
    for (const v of ["Fix the crane", 12, 0, false, true, ["a", "b", ""], [{ text: "Permit", done: true }]]) {
      const enc = encodeValue(v as never)!;
      expect(decodeCell(enc)).toEqual({ blank: false, value: v });
    }
  });

  it("nothing in it is a blank", () => {
    for (const v of [undefined, "", "   ", [], ["", " "]]) expect(isEmptyValue(v as never)).toBe(true);
    for (const v of [0, false, "x", ["", "x"]]) expect(isEmptyValue(v as never)).toBe(false);
    expect(decodeCell(encodeValue(undefined)!)).toEqual({ blank: true, value: undefined });
    expect(decodeCell({ value: "{broken" })).toEqual({ blank: true, value: undefined });
  });

  it("a value past 400 characters goes to the long column, and one past 4,000 is refused", () => {
    const short = encodeValue("x".repeat(300))!;
    expect(short.long).toBeUndefined();
    const long = encodeValue("x".repeat(900))!;
    expect(long.value).toBe("@long");
    expect(long.long!.length).toBe(902);
    expect(decodeCell(long).value).toBe("x".repeat(900));
    expect(encodeValue("x".repeat(4100))).toBeNull();
  });
});

describe("what a field shows on a day or shift", () => {
  const blankEach = field("note");
  const carried = field("limit", { carry: true });
  const write = (book: CellBook, f: AdvField, date: string, shift: "-" | "D" | "N", value: unknown) => {
    const w = fieldWrite("r1", f, date, shift, value as never)!;
    for (const d of w.del) book.remove(d.key, d.date, d.shift);
    book.add(w.put);
  };

  it("a blank-each-time field shows its own entry and nothing else", () => {
    const book = new CellBook();
    write(book, blankEach, "2026-12-20", "D", "Yesterday's");
    expect(readField(book, "r1", blankEach, "2026-12-20", "D")).toEqual({ value: "Yesterday's", own: true });
    expect(readField(book, "r1", blankEach, "2026-12-20", "N")).toEqual({ value: undefined, own: false });
    expect(readField(book, "r1", blankEach, "2026-12-21", "D")).toEqual({ value: undefined, own: false });
  });

  it("clearing a blank-each-time field removes its entry", () => {
    const book = new CellBook();
    write(book, blankEach, "2026-12-20", "D", "x");
    write(book, blankEach, "2026-12-20", "D", "");
    expect(book.size).toBe(0);
  });

  it("a carried field shows the latest value before, with the day and shift it was entered", () => {
    const book = new CellBook();
    write(book, carried, "2026-12-18", "N", "Crane 2 down");
    expect(readField(book, "r1", carried, "2026-12-18", "N")).toEqual({ value: "Crane 2 down", own: true });
    expect(readField(book, "r1", carried, "2026-12-21", "D")).toEqual({ value: "Crane 2 down", own: false, since: { date: "2026-12-18", shift: "N" } });
    // nothing carries BACK to before it was entered
    expect(readField(book, "r1", carried, "2026-12-18", "D")).toEqual({ value: undefined, own: false });
  });

  it("typing in a carried field makes it that shift's own, and later shifts carry the new value", () => {
    const book = new CellBook();
    write(book, carried, "2026-12-18", "N", "Crane 2 down");
    write(book, carried, "2026-12-20", "D", "Crane 2 back");
    expect(readField(book, "r1", carried, "2026-12-20", "D")).toEqual({ value: "Crane 2 back", own: true });
    expect(readField(book, "r1", carried, "2026-12-19", "D").value).toBe("Crane 2 down");
    expect(readField(book, "r1", carried, "2026-12-21", "N")).toEqual({ value: "Crane 2 back", own: false, since: { date: "2026-12-20", shift: "D" } });
  });

  it("clearing a carried field keeps a deliberate blank, so later shifts see an empty field", () => {
    const book = new CellBook();
    write(book, carried, "2026-12-18", "N", "Crane 2 down");
    write(book, carried, "2026-12-20", "D", "");
    expect(book.size).toBe(2);
    expect(readField(book, "r1", carried, "2026-12-20", "D")).toEqual({ value: undefined, own: true });
    expect(readField(book, "r1", carried, "2026-12-21", "D")).toEqual({ value: undefined, own: false });
    // and the earlier shifts still show what was true then
    expect(readField(book, "r1", carried, "2026-12-19", "N").value).toBe("Crane 2 down");
  });

  it("a day's entry sorts with its day shift, before its night", () => {
    const book = new CellBook();
    write(book, carried, "2026-12-20", "-", "A");
    expect(readField(book, "r1", carried, "2026-12-20", "N").value).toBe("A");
    expect(readField(book, "r1", carried, "2026-12-20", "D").value).toBeUndefined();
  });

  it("a field switched from blank to carried keeps what it held", () => {
    const book = new CellBook();
    write(book, { ...carried, carry: false }, "2026-12-19", "D", "Was blank-each-time");
    expect(readField(book, "r1", carried, "2026-12-21", "D")).toEqual({ value: "Was blank-each-time", own: false, since: { date: "2026-12-19", shift: "D" } });
    // saving it again that day leaves one entry, under the carried key
    write(book, carried, "2026-12-19", "D", "Now carried");
    expect(book.size).toBe(1);
    expect(book.get(fieldKey("r1", "limit", true), "2026-12-19", "D")?.value).toBe(JSON.stringify("Now carried"));
  });

  it("a value too long to keep is refused, and nothing is written", () => {
    expect(fieldWrite("r1", blankEach, "2026-12-20", "D", "x".repeat(5000))).toBeNull();
  });

  it("a short value written over a long one clears the long column", () => {
    const w = fieldWrite("r1", blankEach, "2026-12-20", "D", "short")!;
    expect(w.put[0].long).toBe("");
    expect(fieldWrite("r1", blankEach, "2026-12-20", "D", "y".repeat(600))!.put[0].value).toBe("@long");
  });
});

describe("how much fits", () => {
  it("the table needs room for its days, its wide cell and its fields", () => {
    expect(tableMinWidth(true)).toBeGreaterThan(tableMinWidth(false));
    // a phone is always blocks; a tablet on its side keeps the table
    expect(tableMinWidth(true)).toBeGreaterThan(380);
    expect(tableMinWidth(true)).toBeLessThan(1000);
  });

  it("history with the fields hidden is whole weeks, one to five", () => {
    expect(longRunDays(300)).toBe(7);
    expect(longRunDays(700) % 7).toBe(0);
    expect(longRunDays(5000)).toBe(35);
    expect(longRunDays(1200)).toBeGreaterThan(7);
  });
});
