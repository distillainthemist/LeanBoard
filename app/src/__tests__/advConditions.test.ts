// The Advanced winning conditions card's rules
// (docs/advanced-conditions-plan-2026-12-21.md): the settings made safe,
// the days and shifts, the crew on shift, marks, field values and what a
// carried field shows.

import { describe, expect, it } from "vitest";
import {
  actionWords,
  addDaysIso,
  addPeriods,
  figureKey,
  figureOf,
  figureWords,
  judge,
  limitsProblem,
  newCondition,
  targetWords,
  carriedPrefix,
  intervalOf,
  periodOf,
  periodRun,
  AdvConfig,
  AdvField,
  CellBook,
  cellShift,
  rowMarking,
  splitFill,
  conditionsOf,
  conditionsToSpecific,
  conditionsToStandard,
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
  ADV_SETTINGS_KEY,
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

const cond = (id: string, name: string) => newCondition(id, name);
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

  it("settings with no ids read the SAME twice: an id is what the series is keyed by", () => {
    // found in the harness, 2026-12-21: a place stored with no rows was
    // given a random row id at every read, so its marks never showed again
    const raw = { conditions: [{ name: "Staffing" }, { name: "Equipment" }], fields: [{ label: "Note" }], groups: [{ department: "Carbon", area: "Bake", rows: [] }, { department: "Carbon", area: "Green", rows: [{ kind: "hand" }, { kind: "hand" }] }] };
    const a = parseAdvConfig(raw);
    const b = parseAdvConfig(JSON.parse(JSON.stringify(raw)));
    expect(a).toEqual(b);
    const rowIds = a.groups.flatMap((g) => g.rows.map((r) => r.id));
    expect(new Set(rowIds).size).toBe(3);
    expect(a.conditions.map((c) => c.id)).toEqual(["c0", "c1"]);
    expect(a.fields.map((f) => f.id)).toEqual(["f0"]);
    // and reading what was read changes nothing
    expect(parseAdvConfig(a)).toEqual(a);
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

describe("names", () => {
  it("a row is named by itself, by its team, or by its pattern", () => {
    const rows = slide().groups[0].rows;
    expect(rowTitle(rows[0], "Continuous")).toBe("Continuous");
    expect(rowTitle({ ...rows[0], name: "Shift" }, "Continuous")).toBe("Shift");
    expect(rowTitle(rows[1])).toBe("Bake day crew");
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

  // one heading over the wide column called a day crew's mark a night's
  // (Ben, test 3 of the round): each row says its own
  it("each row says its own day or night, and a day row says Day on a night", () => {
    const night = { date: "2026-12-21", shift: "N" as const };
    const day = { date: "2026-12-21", shift: "D" as const };
    expect(rowMarking("shift", night, true, "Bake C")).toBe("Night · Bake C on");
    expect(rowMarking("shift", day, true, "Bake A")).toBe("Day · Bake A on");
    expect(rowMarking("day", night, true, "")).toBe("Day");
    expect(rowMarking("day", night, true, "Fitters")).toBe("Day · Fitters on");
    expect(rowMarking("shift", night, true, "")).toBe("Night");
  });

  it("a day and night cell always has a line between its halves, also where both are one colour", () => {
    const same = splitFill("#2e7d32", "#2e7d32", "#ffffff");
    expect(same).toContain("#ffffff calc(50% - 0.75px) calc(50% + 0.75px)");
    expect(same.startsWith("linear-gradient(to bottom right, #2e7d32 0 calc(50% - 0.75px)")).toBe(true);
    expect(same.endsWith("#2e7d32 calc(50% + 0.75px) 100%)")).toBe(true);
    expect(splitFill("#aaa", "#bbb", "#000")).toContain("#aaa 0 ");
  });

  it("a card with no night rows says only who is on", () => {
    const slot = { date: "2026-12-21", shift: "D" as const };
    expect(rowMarking("day", slot, false, "Bake A")).toBe("Bake A on");
    expect(rowMarking("day", slot, false, "")).toBe("");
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

describe("the interval: days, weekdays or weeks (issue review 2026-12-30)", () => {
  const plain = (over: object = {}) => parseAdvConfig({ interval: "week", conditions: [cond("a", "A")], groups: [{ id: "g", department: "Carbon", rows: [] }], ...over });
  it("is the card's choice, and every day while a row needs its days", () => {
    expect(intervalOf(parseAdvConfig({}))).toBe("day");
    expect(intervalOf(parseAdvConfig({ interval: "fortnight" }))).toBe("day");
    expect(intervalOf(plain())).toBe("week");
    // a team with no roster does not need them
    expect(intervalOf(plain({ groups: [{ id: "g", rows: [{ id: "r", kind: "team", team: "Days" }] }] }))).toBe("week");
    const rostered = plain({ groups: [{ id: "g", rows: [{ id: "r", kind: "pattern", pattern: "p" }] }] });
    expect(intervalOf(rostered)).toBe("day");
    expect(rostered.interval).toBe("week"); // kept for when no row does
    expect(intervalOf(plain({ groups: [{ id: "g", rows: [{ id: "r", kind: "hand", grain: "shift" }] }] }))).toBe("day");
  });
  it("a week is known by its Monday, across a month and a year", () => {
    expect(periodOf("week", "2027-01-05")).toBe("2027-01-04");
    expect(periodOf("week", "2027-01-04")).toBe("2027-01-04");
    expect(periodOf("week", "2027-01-03")).toBe("2026-12-28");
    const run = periodRun("week", "2027-01-05", 7);
    expect(run.map((d) => d.date)).toEqual(["2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04"]);
    expect(run.map((d) => d.over)).toEqual(["Nov", "", "Dec", "", "", "", "Jan"]);
    expect(run[6].title).toBe("Week of 4 Jan");
  });
  it("weekdays pass over the weekend; a weekend's meeting is its Friday's", () => {
    expect(periodOf("weekday", "2027-01-02")).toBe("2027-01-01");
    expect(periodOf("weekday", "2027-01-03")).toBe("2027-01-01");
    expect(periodRun("weekday", "2027-01-05", 7).map((d) => d.date)).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-04", "2027-01-05"]);
    expect(addPeriods("weekday", "2027-01-01", 1)).toBe("2027-01-04");
    expect(addPeriods("weekday", "2027-01-04", -1)).toBe("2027-01-01");
  });
  it("steps, follows and stays changeable by its own columns", () => {
    const last = lastSlot("2027-01-04", false);
    expect(stepSlot({ date: "2027-01-04", shift: "D" }, -1, false, last, "week").date).toBe("2026-12-28");
    expect(stepSlot({ date: "2027-01-04", shift: "D" }, 1, false, last, "week").date).toBe("2027-01-04");
    expect(dayEditable("2026-11-23", "2027-01-04", "week")).toBe(true);
    expect(dayEditable("2026-11-16", "2027-01-04", "week")).toBe(false);
    expect(runEndFor("2027-01-04", "2026-11-16", "2027-01-04", 7, "week")).toBe("2026-12-28");
    expect(actionWords("Carbon", "", "", "Plan kept", "2027-01-04", "-", "week")).toBe("Carbon · Plan kept · Week of 4 Jan");
  });
  it("a week's entries never read as a day's, nor a day's as a week's; days and weekdays are the same entries", () => {
    expect(markKey("r", "a", "week")).not.toBe(markKey("r", "a", "day"));
    expect(markKey("r", "a", "weekday")).toBe(markKey("r", "a", "day"));
    const book = new CellBook();
    const f = field("x", { carry: true });
    book.add(fieldWrite("r", f, "2027-01-04", "-", "the day's")!.put);
    expect(readField(book, "r", f, "2027-01-04", "-", "week").value).toBeUndefined();
    book.add(fieldWrite("r", f, "2026-12-28", "-", "the week's", "week")!.put);
    expect(readField(book, "r", f, "2027-01-04", "-", "week")).toMatchObject({ value: "the week's", own: false, since: { date: "2026-12-28" } });
    expect(fieldWrite("r", f, "2026-12-28", "-", "v", "week")!.put[0].key.startsWith(carriedPrefix("week"))).toBe(true);
  });
});

describe("a number with a target (issue review 2026-12-30)", () => {
  const n = (over: object) => parseAdvConfig({ conditions: [{ id: "p", name: "Plan", kind: "number", unit: "%", ...over }] }).conditions[0];
  it("is judged by the metrics' own rule", () => {
    const only = n({ target: 80 });
    expect([84, 80, 79.9, 0].map((v) => judge(only, v))).toEqual(["green", "green", "amber", "amber"]);
    const floor = n({ target: 80, low: 70 });
    expect([80, 75, 70, 69].map((v) => judge(floor, v))).toEqual(["green", "amber", "amber", "red"]);
    const ceiling = n({ target: 1, high: 3 });
    expect([0, 1, 2, 3, 4].map((v) => judge(ceiling, v))).toEqual(["green", "green", "amber", "amber", "red"]);
    expect(judge(n({}), 5)).toBeNull();
  });
  it("reads as it is meant to, and says what it is judged by", () => {
    expect(figureWords(84.5, "%")).toBe("84.5%");
    expect(figureWords(12, "t")).toBe("12 t");
    expect(targetWords(n({ target: 80, low: 70 }))).toBe("Target 80% · at least 70%");
    expect(targetWords(n({ high: 3, unit: "" }))).toBe("At most 3");
    expect(targetWords(n({}))).toBe("");
    expect(limitsProblem(n({ low: 90, high: 10 }))).toMatch(/above the upper/);
    expect(limitsProblem(n({ target: 60, low: 70 }))).toMatch(/below the lower/);
    expect(limitsProblem(n({ target: 80, low: 70, high: 90 }))).toBe("");
  });
  it("a stored condition from before is a mark, and a figure is never read from a mark nor a mark from a figure", () => {
    expect(parseAdvConfig({ conditions: [{ id: "a", name: "A" }] }).conditions[0]).toEqual(newCondition("a", "A"));
    expect(n({ target: "80" }).target).toBeNull();
    expect(figureKey("r", "p")).not.toBe(markKey("r", "p"));
    expect(figureKey("r", "p", "week")).not.toBe(figureKey("r", "p"));
    expect(figureOf({ value: "0" })).toBe(0);
    for (const v of ["", " ", "good", "1e999"]) expect(figureOf({ value: v })).toBeUndefined();
    expect(figureOf(undefined)).toBeUndefined();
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

// ---- the site's rosters, and what the builder does to the settings ----

import { cardDayStart, hasCarried, rowChoices, rowRosters, teamsUnder, withLiveGrains } from "../../../controls/AdvancedConditions/rosters";
import { addHandGroup, addHandRow, groupsFromTicks, hasChoice, inOrganisation, removeRow, rowStillOffered, setChoice, siteDiffers, takeSite } from "../../../controls/AdvancedConditions/build";

const PATTERNS = [
  { id: "p1", name: "Continuous", pattern: "2D-2N-4O", baseDate: "2026-12-01", crews: ["A", "B", "C", "D"], dayStart: "07:00" },
  { id: "p2", name: "Four on four off", pattern: "4D-4O", baseDate: "2026-12-01", crews: ["X", "Y"], dayStart: "06:00" },
];
const TEAMS = [
  { department: "Carbon", area: "Bake", team: "Bake A crew", pattern: "p1", place: "A" },
  { department: "Carbon", area: "Bake", team: "Bake B crew", pattern: "p1", place: "B" },
  { department: "Carbon", area: "Bake", team: "Bake day crew", pattern: "", place: "" },
  { department: "Carbon", area: "Green", team: "Green X", pattern: "p2", place: "X" },
  { department: "Maintenance", area: "Workshop", team: "Workshop days", pattern: "", place: "" },
  { department: "Maintenance", area: "Workshop", team: "Old roster team", pattern: "gone", place: "A" },
];
const BAKE = { department: "Carbon", area: "Bake" };

describe("the rows Organisation offers for a place", () => {
  it("an area: each roster its teams follow, with its crews, then each team with no roster", () => {
    const got = rowChoices(BAKE, PATTERNS, TEAMS);
    expect(got.map((c) => [c.kind, c.name, c.grain])).toEqual([
      ["pattern", "Continuous", "shift"],
      ["team", "Bake day crew", "day"],
    ]);
    expect(got[0].detail).toBe("A: Bake A crew · B: Bake B crew");
  });

  it("a pattern with no night is one mark a day", () => {
    expect(rowChoices({ department: "Carbon", area: "Green" }, PATTERNS, TEAMS)[0]).toMatchObject({ name: "Four on four off", grain: "day" });
  });

  it("a department gathers its areas' teams, and a team on a pattern the site no longer has is a team by name", () => {
    const got = rowChoices({ department: "Maintenance", area: "" }, PATTERNS, TEAMS);
    expect(got.map((c) => c.name)).toEqual(["Old roster team", "Workshop days"]);
    expect(got[0].detail).toBe("Workshop");
    expect(teamsUnder(TEAMS, { department: "Carbon", area: "" })).toHaveLength(4);
  });

  it("a place with no team offers nothing: it is one row, one mark a day", () => {
    expect(rowChoices({ department: "Carbon", area: "Rodding Room" }, PATTERNS, TEAMS)).toEqual([]);
  });
});

describe("each pattern row's roster, as the site holds it now", () => {
  const cfg = parseAdvConfig({
    site: "Bell Bay",
    groups: [
      { id: "bake", department: "Carbon", area: "Bake", rows: [{ id: "bks", kind: "pattern", pattern: "p1", grain: "day" }, { id: "bkd", kind: "team", team: "Bake day crew" }] },
      { id: "x", department: "Carbon", area: "Green", rows: [{ id: "lost", kind: "pattern", pattern: "gone", grain: "shift" }] },
    ],
  });
  const rosters = rowRosters(cfg, PATTERNS, TEAMS);

  it("carries the pattern, its places and this area's teams by place", () => {
    expect(Object.keys(rosters)).toEqual(["bks"]);
    expect(rosters.bks).toMatchObject({ name: "Continuous", pattern: "2D-2N-4O", places: ["A", "B", "C", "D"], dayStart: "07:00" });
    expect(rosters.bks.teams).toEqual({ a: ["Bake A crew"], b: ["Bake B crew"] });
  });

  it("a row's grain is put right from its pattern, and a row with no roster keeps its own", () => {
    const live = withLiveGrains(cfg, rosters);
    expect(live.groups[0].rows[0].grain).toBe("shift");
    expect(live.groups[1].rows[0].grain).toBe("shift");
    expect(withLiveGrains(live, rosters)).toBe(live);
  });

  it("the card opens by the first day-and-night row's own day start", () => {
    expect(cardDayStart(withLiveGrains(cfg, rosters), rosters)).toBe("07:00");
    expect(cardDayStart(cfg, {})).toBe("06:00");
  });

  it("knows whether any field in use is carried", () => {
    expect(hasCarried(cfg)).toBe(false);
    expect(hasCarried({ ...cfg, fields: [field("a", { carry: true })] })).toBe(true);
    const spec = { ...cfg, fieldMode: "specific" as const, fields: [field("a", { carry: true })] };
    expect(hasCarried(spec)).toBe(false);
  });
});

describe("what the builder does to the settings", () => {
  const start = parseAdvConfig({ site: "Bell Bay" });
  const choices = rowChoices(BAKE, PATTERNS, TEAMS);

  it("a place ticked in the tree is a group with one plain row; one unticked goes; the rest keep their ids", () => {
    const one = groupsFromTicks(start, [BAKE]);
    expect(one.groups).toHaveLength(1);
    expect(one.groups[0].rows[0].kind).toBe("whole");
    const two = groupsFromTicks(one, [{ department: "Carbon", area: "Green" }, BAKE]);
    expect(two.groups.map((g) => g.area)).toEqual(["Bake", "Green"]);
    expect(two.groups[0].id).toBe(one.groups[0].id);
    expect(two.groups[0].rows[0].id).toBe(one.groups[0].rows[0].id);
    expect(groupsFromTicks(two, [{ department: "Carbon", area: "Green" }]).groups.map((g) => g.area)).toEqual(["Green"]);
  });

  it("a heading made by hand is never taken away by the tree", () => {
    const hand = addHandGroup(start, "Contractors");
    expect(groupsFromTicks(hand, []).groups.map((g) => g.name)).toEqual(["Contractors"]);
  });

  it("the first roster ticked takes over the plain row and KEEPS its id, so its history carries on", () => {
    const one = groupsFromTicks(start, [BAKE]);
    const id = one.groups[0].rows[0].id;
    const withRoster = setChoice(one, one.groups[0].id, choices[0], true);
    expect(withRoster.groups[0].rows).toHaveLength(1);
    expect(withRoster.groups[0].rows[0]).toMatchObject({ id, kind: "pattern", pattern: "p1", grain: "shift" });
    expect(hasChoice(withRoster.groups[0], choices[0])).toBe(true);
  });

  it("a second row is a new row; unticking leaves the other; unticking the last leaves the plain row with the same id", () => {
    const one = groupsFromTicks(start, [BAKE]);
    const gid = one.groups[0].id;
    const both = setChoice(setChoice(one, gid, choices[0], true), gid, choices[1], true);
    expect(both.groups[0].rows.map((r) => r.kind)).toEqual(["pattern", "team"]);
    expect(new Set(both.groups[0].rows.map((r) => r.id)).size).toBe(2);
    const dayOnly = setChoice(both, gid, choices[0], false);
    expect(dayOnly.groups[0].rows.map((r) => r.team)).toEqual(["Bake day crew"]);
    const none = setChoice(dayOnly, gid, choices[1], false);
    expect(none.groups[0].rows).toHaveLength(1);
    expect(none.groups[0].rows[0]).toMatchObject({ id: dayOnly.groups[0].rows[0].id, kind: "whole", team: "", grain: "day" });
  });

  it("ticking what is already ticked changes nothing", () => {
    const one = setChoice(groupsFromTicks(start, [BAKE]), groupsFromTicks(start, [BAKE]).groups[0].id, choices[0], true);
    expect(one.groups[0].rows).toHaveLength(1);
  });

  it("a row made by hand has a name and a grain, and is removed like any other", () => {
    const one = groupsFromTicks(start, [BAKE]);
    const gid = one.groups[0].id;
    const hand = addHandRow(one, gid, "Two shifts", "shift");
    expect(hand.groups[0].rows[0]).toMatchObject({ kind: "hand", name: "Two shifts", grain: "shift", id: one.groups[0].rows[0].id });
    const two = addHandRow(hand, gid, "Days", "day");
    expect(two.groups[0].rows).toHaveLength(2);
    expect(removeRow(two, gid, two.groups[0].rows[1].id).groups[0].rows).toHaveLength(1);
  });

  it("says when a place, a roster or a team has gone from Organisation", () => {
    const tree = [{ department: "Carbon", areas: ["Bake", "Green"] }];
    const g = groupsFromTicks(start, [BAKE, { department: "Carbon", area: "Old area" }, { department: "Gone dept", area: "" }]).groups;
    expect(g.map((x) => inOrganisation(x, tree))).toEqual([true, false, false]);
    expect(inOrganisation(addHandGroup(start, "By hand").groups[0], tree)).toBe(true);
    const rows = parseAdvConfig({ groups: [{ rows: [{ kind: "pattern", pattern: "gone" }, { kind: "pattern", pattern: "p1" }, { kind: "team", team: "bake DAY crew" }, { kind: "hand" }] }] }).groups[0].rows;
    expect(rows.map((r) => rowStillOffered(r, choices))).toEqual([false, true, true, true]);
  });
});

import mountSrc from "../conditions/advancedCard.ts?raw";
import editorSrc from "../../../controls/AdvancedConditions/editor.ts?raw";
import builderSrc from "../conditions/advancedSettings.ts?raw";

// The card is mounted from its own lazy module, so the audit of the
// inline mounters (mounterWiring.test.ts) does not see it: the same
// check, here. An editor capability the mount never calls is a setting
// that shows and does nothing.
describe("the card's mount applies what its editor supports", () => {
  for (const setter of ["setPeople", "setDisableActions", "setOptions", "setReadOnly", "setTheme", "setChrome", "setActions"]) {
    it(`calls ${setter}`, () => {
      expect(editorSrc).toMatch(new RegExp(`\\b${setter}\\s*\\(`));
      expect(mountSrc).toContain(`.${setter}(`);
    });
  }

  it("writes nothing to the series at design time", () => {
    expect(mountSrc).toMatch(/if \(live\) void guardSave\([^\n]*applySeries\(/);
    expect(mountSrc.match(/applySeries\(/g)).toHaveLength(1);
  });
});

// The card studio keeps the builder out of the page until "Card
// specific" is opened. A load that repaints only while the pane is
// attached is dropped when it ends first, and the pane reads
// "Loading…" for good (Ben, test 1 of the round, 2026-12-21).
describe("the builder's load", () => {
  it("repaints whether or not its pane is in the page", () => {
    expect(builderSrc).not.toMatch(/box\.isConnected/);
    // the load cannot throw (loadTree answers an empty tree), and the
    // repaint follows it with nothing between that could skip it
    expect(builderSrc).toMatch(/tree = await loadTree\([^\n]*\n(\s*\/\/[^\n]*\n)*\s*paint\(\);/);
    expect(builderSrc).toMatch(/const loadTree = async \(site: string\): Promise<Tree> => \{[\s\S]*?\} catch \(err\) \{[\s\S]*?return \{ site, departments: \[\], patterns: \[\], teams: \[\] \};/);
  });
});

// Every change redraws the builder. Emptied first, its pane collapsed
// and the properties pane's scroll went to the top (Ben, test 5).
describe("the builder's redraw", () => {
  it("holds the pane's height while it is emptied and drawn again", () => {
    expect(builderSrc).toMatch(/box\.style\.minHeight = `\$\{box\.offsetHeight\}px`;\s*try \{\s*paintInto\(\);\s*\} finally \{\s*box\.style\.minHeight = "";/);
  });
});

// A meeting made by "Replicate" keeps its cards word for word, the
// card's stored site included, after its own site is changed (issue
// review 2026-12-24, issue 7).
describe("a card whose areas are another site's than its board's", () => {
  const start = parseAdvConfig({ site: "Bell Bay", conditions: [{ id: "c1", name: "Safe" }], fields: [{ id: "f1", type: "text", label: "Notes" }] });
  const bakeChoices = rowChoices(BAKE, PATTERNS, TEAMS);
  // Bell Bay's card: Bake with a roster row, a team row and a hand row;
  // Green with its plain row; a heading made by hand
  let card = groupsFromTicks(start, [BAKE, { department: "Carbon", area: "Green" }, { department: "Maintenance", area: "Workshop" }]);
  const bake = card.groups[0].id;
  card = setChoice(card, bake, bakeChoices.find((c) => c.kind === "pattern")!, true);
  card = setChoice(card, bake, bakeChoices.find((c) => c.kind === "team")!, true);
  card = addHandRow(card, bake, "Contractors", "day");
  card = addHandGroup(card, "Visitors");
  // the other site: Carbon has Bake and Rodding, no Green; no Maintenance
  const OTHER_TREE = [{ department: "Carbon", areas: ["Bake", "Rodding"] }];
  const OTHER_TEAMS = [{ department: "Carbon", area: "Bake", team: "Bake day crew", pattern: "", place: "" }];
  // its own roster has the SAME id as Bell Bay's: an older pattern's id
  // is its position in the site's list
  const OTHER_PATTERNS = [{ id: "p1", name: "Days only", pattern: "5D-2O", baseDate: "2026-12-01", crews: ["A"], dayStart: "07:00" }];
  const moved = takeSite(card, "Yarwun", OTHER_TREE, (g) => rowChoices(g, OTHER_PATTERNS, OTHER_TEAMS));

  it("is said only when both sites are known and differ", () => {
    expect(siteDiffers({ site: "Bell Bay" }, "Yarwun")).toBe(true);
    expect(siteDiffers({ site: "Bell Bay" }, "bell bay ")).toBe(false);
    expect(siteDiffers({ site: "" }, "Yarwun")).toBe(false);
    expect(siteDiffers({ site: "Bell Bay" }, "")).toBe(false);
  });
  it("takes the board's site: a place of the same name is kept with its id, the others go", () => {
    expect(moved.site).toBe("Yarwun");
    expect(moved.groups.map((g) => [g.department, g.area, g.name])).toEqual([
      ["Carbon", "Bake", ""],
      ["", "", "Visitors"],
    ]);
    expect(moved.groups[0].id).toBe(bake);
  });
  it("in a kept place a roster's row goes, even where the new site has a roster of the same id", () => {
    const rows = moved.groups[0].rows;
    expect(rows.some((r) => r.kind === "pattern")).toBe(false);
    // the team of the same name, and the row made by hand, stay with their ids
    const before = card.groups[0].rows;
    expect(rows.map((r) => [r.kind, r.team || r.name, r.id])).toEqual(before.filter((r) => r.kind !== "pattern").map((r) => [r.kind, r.team || r.name, r.id]));
    expect(rows.map((r) => r.kind)).toContain("team");
    expect(rows.map((r) => r.kind)).toContain("hand");
  });
  it("a team's row goes where the new site has no team of that name there", () => {
    const got = takeSite(card, "Yarwun", OTHER_TREE, () => []);
    expect(got.groups[0].rows.map((r) => r.kind).sort()).toEqual(["hand"]);
  });
  it("a kept place left with no row gets its one plain row, with an id no row has", () => {
    let only = groupsFromTicks(start, [BAKE]);
    const g = only.groups[0].id;
    only = setChoice(only, g, bakeChoices.find((c) => c.kind === "pattern")!, true);
    expect(only.groups[0].rows.map((r) => r.kind)).toEqual(["pattern"]);
    const got = takeSite(only, "Yarwun", OTHER_TREE, () => []);
    expect(got.groups[0].rows.map((r) => r.kind)).toEqual(["whole"]);
    expect(got.groups[0].rows[0].id).not.toBe(only.groups[0].rows[0].id);
  });
  it("the card's standard conditions and fields stay, and the settings handed in are not changed", () => {
    expect(moved.conditions).toEqual(card.conditions);
    expect(moved.fields).toEqual(card.fields);
    expect(card.site).toBe("Bell Bay");
    expect(card.groups).toHaveLength(4);
  });
  it("the builder says it, and changes nothing until its button is pressed", () => {
    expect(builderSrc).toContain("if (tree && siteDiffers(cfg, boardSite)) {");
    expect(builderSrc).toContain("commit(takeSite(cfg, to, next.departments, (g) => rowChoices(g, next.patterns, next.teams)));");
    // the card's own site still decides what the builder shows
    expect(builderSrc).toContain('tree = await loadTree(cfg.site !== "" ? cfg.site : boardSite);');
    // and the running card is not part of this
    expect(mountSrc).not.toContain("takeSite");
  });
});
