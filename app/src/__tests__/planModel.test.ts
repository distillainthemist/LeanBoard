import { describe, expect, it } from "vitest";
import { newAction, type LtkAction } from "../../../shared/schema/actions";
import {
  addContext,
  columnOf,
  columnsOf,
  contextNameRefusal,
  contextOf,
  contextsOf,
  contextUse,
  CONTEXTS_MAX,
  daysBetween,
  dayWords,
  emptyPlan,
  heldByOthers,
  inPlan,
  markReviewed,
  nextGroups,
  overruledDay,
  parsePlan,
  place,
  placeInContext,
  planJson,
  putAway,
  removeContext,
  renameContext,
  reviewLine,
  saveRefusal,
  setContext,
  setContexts,
  setNotBefore,
  SUGGESTED_CONTEXTS,
  tidy,
  type Plan,
} from "../plan/model";

// The personal plan (Ben, 2026-12-24): GTD's four lists, each person's
// own contexts, a "not before" day, a review date. Nothing on an action
// changes; the Inbox is whatever has no entry.

const TODAY = "2026-12-24";
const ME = "me-1";

const act = (id: string, due = "2027-01-15", who: string[] = [ME]): LtkAction => {
  const a = newAction({ source: "leanhub", sourceId: "" });
  a.id = id;
  a.description = `Do ${id}`;
  a.due = due;
  a.assignees = who.map((w) => ({ whoId: w, who: w, done: false }));
  return a;
};

describe("the Inbox is not stored", () => {
  it("an action with no entry is in the Inbox", () => {
    expect(columnOf(act("a"), emptyPlan(), TODAY)).toBe("inbox");
  });

  it("placing an action back in the Inbox leaves nothing behind", () => {
    let plan = place(emptyPlan(), "a", "next");
    expect(Object.keys(plan.entries)).toEqual(["a"]);
    plan = place(plan, "a", "inbox");
    expect(plan.entries).toEqual({});
    expect(planJson(plan)).toBe('{"e":{}}');
  });

  it("an Inbox action that carries a context or a day IS stored", () => {
    const plan = setContext(emptyPlan(), "a", "s-desk");
    expect(plan.entries.a).toEqual({ list: "inbox", ctx: "s-desk" });
    expect(columnOf(act("a"), plan, TODAY)).toBe("inbox");
  });
});

describe("placing", () => {
  it("puts an action in each of the lists", () => {
    for (const list of ["next", "waiting", "someday"] as const) {
      expect(columnOf(act("a"), place(emptyPlan(), "a", list), TODAY)).toBe(list);
    }
  });

  it("keeps the context and takes the action out of Not before", () => {
    let plan = placeInContext(emptyPlan(), "a", "s-desk");
    plan = setNotBefore(plan, "a", "2027-01-05", TODAY);
    expect(columnOf(act("a"), plan, TODAY)).toBe("notBefore");
    plan = place(plan, "a", "waiting");
    expect(plan.entries.a).toEqual({ list: "waiting", ctx: "s-desk" });
  });

  it("never alters the plan it was given", () => {
    const plan = emptyPlan();
    place(plan, "a", "next");
    setContext(plan, "a", "s-desk");
    setNotBefore(plan, "a", "2027-01-05", TODAY);
    expect(plan).toEqual(emptyPlan());
  });
});

describe("the not before day", () => {
  it("puts an action away until its day and returns it to the list it came from", () => {
    const plan = setNotBefore(place(emptyPlan(), "a", "waiting"), "a", "2027-01-05", TODAY);
    expect(columnOf(act("a"), plan, TODAY)).toBe("notBefore");
    expect(columnOf(act("a"), plan, "2027-01-04")).toBe("notBefore");
    expect(columnOf(act("a"), plan, "2027-01-05")).toBe("waiting");
  });

  it("works from the Inbox, and comes back to the Inbox", () => {
    const plan = setNotBefore(emptyPlan(), "a", "2027-01-05", TODAY);
    expect(columnOf(act("a"), plan, TODAY)).toBe("notBefore");
    expect(columnOf(act("a"), plan, "2027-01-05")).toBe("inbox");
  });

  it("NEVER hides an action that is late or due today", () => {
    const plan = setNotBefore(place(emptyPlan(), "a", "next"), "a", "2027-01-05", TODAY);
    const late = act("a", "2026-12-20");
    const dueToday = act("a", TODAY);
    const dueTomorrow = act("a", "2026-12-25");
    expect(putAway(late, plan, TODAY)).toBe(false);
    expect(columnOf(late, plan, TODAY)).toBe("next");
    expect(columnOf(dueToday, plan, TODAY)).toBe("next");
    expect(columnOf(dueTomorrow, plan, TODAY)).toBe("notBefore");
    // the card can say which day was overruled
    expect(overruledDay(late, plan, TODAY)).toBe("2027-01-05");
    expect(overruledDay(dueTomorrow, plan, TODAY)).toBe("");
  });

  it("is cleared by a day that is not ahead, or not a day", () => {
    const put = setNotBefore(place(emptyPlan(), "a", "next"), "a", "2027-01-05", TODAY);
    expect(setNotBefore(put, "a", TODAY, TODAY).entries.a).toEqual({ list: "next" });
    expect(setNotBefore(put, "a", "", TODAY).entries.a).toEqual({ list: "next" });
    expect(setNotBefore(put, "a", "soon", TODAY).entries.a).toEqual({ list: "next" });
  });

  it("orders the Not before column by the day each action comes back", () => {
    let plan = setNotBefore(emptyPlan(), "a", "2027-02-01", TODAY);
    plan = setNotBefore(plan, "b", "2027-01-05", TODAY);
    const cols = columnsOf([act("a", "2027-03-01"), act("b", "2027-04-01")], plan, TODAY);
    expect(cols.notBefore.map((a) => a.id)).toEqual(["b", "a"]);
  });
});

describe("contexts are each person's own", () => {
  it("starts from the suggested set until the person changes it", () => {
    expect(emptyPlan().contexts).toBeNull();
    expect(contextsOf(emptyPlan())).toEqual(SUGGESTED_CONTEXTS);
    // an untouched set is not written
    expect(planJson(emptyPlan())).not.toContain('"c"');
  });

  it("adds and renames", () => {
    let plan = addContext(emptyPlan(), "  At   the workshop ", "c1");
    expect(contextsOf(plan).map((c) => c.name)).toEqual(["At desk", "On the floor", "In a meeting", "On a call", "At the workshop"]);
    plan = renameContext(plan, "c1", "Workshop");
    expect(contextsOf(plan).at(-1)).toEqual({ id: "c1", name: "Workshop" });
  });

  it("refuses an empty name, a name already used, and a thirteenth", () => {
    expect(contextNameRefusal(emptyPlan(), "   ")).not.toBe("");
    expect(contextNameRefusal(emptyPlan(), "at DESK")).not.toBe("");
    expect(contextNameRefusal(emptyPlan(), "at DESK", "s-desk")).toBe("");
    expect(addContext(emptyPlan(), "At desk", "c1")).toEqual(emptyPlan());
    let plan: Plan = emptyPlan();
    for (let i = 0; i < 20; i++) plan = addContext(plan, `Context ${i}`, `c${i}`);
    expect(contextsOf(plan)).toHaveLength(CONTEXTS_MAX);
  });

  it("a rename touches no action", () => {
    const placed = placeInContext(emptyPlan(), "a", "s-desk");
    const renamed = renameContext(placed, "s-desk", "Office");
    expect(renamed.entries).toEqual(placed.entries);
    expect(contextOf(renamed, "a")?.name).toBe("Office");
  });

  it("deleting a context sends its actions to No context, never off the plan", () => {
    let plan = placeInContext(emptyPlan(), "a", "s-desk");
    plan = placeInContext(plan, "b", "s-floor");
    plan = setContext(plan, "c", "s-desk"); // still in the Inbox
    plan = removeContext(plan, "s-desk");
    expect(contextsOf(plan).some((c) => c.id === "s-desk")).toBe(false);
    expect(plan.entries.a).toEqual({ list: "next" });
    expect(plan.entries.b).toEqual({ list: "next", ctx: "s-floor" });
    // the Inbox one had nothing else on it: back to an unstored Inbox
    expect(plan.entries.c).toBeUndefined();
  });

  it("takes an edited set whole, over the plan as it stands", () => {
    let plan = placeInContext(emptyPlan(), "a", "s-desk");
    plan = placeInContext(plan, "b", "s-call");
    const out = setContexts(plan, [
      { id: "s-call", name: "  Phone  " },
      { id: "c9", name: "Workshop" },
      { id: "c10", name: "workshop" }, // the same name again
      { id: "c11", name: "   " },
    ]);
    expect(contextsOf(out)).toEqual([
      { id: "s-call", name: "Phone" },
      { id: "c9", name: "Workshop" },
    ]);
    // "At desk" is gone from the set: its action stays in Next, with none
    expect(out.entries.a).toEqual({ list: "next" });
    expect(out.entries.b).toEqual({ list: "next", ctx: "s-call" });
    // an emptied set is the person's choice, not the suggested set again
    expect(contextsOf(setContexts(plan, []))).toEqual([]);
  });

  it("gives a context only if it is one of the person's", () => {
    expect(setContext(emptyPlan(), "a", "nope").entries).toEqual({});
    const plan = setContext(place(emptyPlan(), "a", "next"), "a", "s-call");
    expect(setContext(plan, "a", "").entries.a).toEqual({ list: "next" });
    expect(contextUse(placeInContext(plan, "b", "s-call"))).toEqual({ "s-call": 2 });
  });

  it("groups Next under the contexts in their order, then No context", () => {
    let plan = placeInContext(emptyPlan(), "a", "s-floor");
    plan = place(plan, "b", "next");
    plan = placeInContext(plan, "c", "s-floor");
    const next = columnsOf([act("a", "2027-02-01"), act("b"), act("c", "2027-01-02")], plan, TODAY).next;
    const groups = nextGroups(next, plan);
    expect(groups.map((g) => g.name)).toEqual(["At desk", "On the floor", "In a meeting", "On a call", "No context"]);
    expect(groups[1]!.actions.map((a) => a.id)).toEqual(["c", "a"]);
    expect(groups[4]!.actions.map((a) => a.id)).toEqual(["b"]);
    // an empty context is still a group: somewhere to drop a card
    expect(groups[0]!.actions).toEqual([]);
  });
});

describe("which actions the plan holds", () => {
  it("holds open actions assigned to the person whose own part is not done", () => {
    expect(inPlan(act("a"), ME)).toBe(true);
    expect(inPlan(act("a", "2027-01-15", ["other"]), ME)).toBe(false);
    const shared = act("a", "2027-01-15", [ME, "other"]);
    shared.assignees[0]!.done = true;
    expect(inPlan(shared, ME)).toBe(false);
    for (const status of ["done", "cancelled", "verify"] as const) {
      const a = act("a");
      a.status = status;
      expect(inPlan(a, ME)).toBe(false);
    }
  });

  it("never holds what the person only supports", () => {
    const a = act("a", "2027-01-15", ["other"]);
    a.supporters = [{ whoId: ME, who: "Me" }];
    expect(inPlan(a, ME)).toBe(false);
  });
});

describe("the weekly review", () => {
  it("says when the plan was last reviewed and when a review is due", () => {
    expect(reviewLine(emptyPlan(), TODAY)).toEqual({ words: "Not reviewed yet", due: false });
    expect(reviewLine(place(emptyPlan(), "a", "next"), TODAY)).toEqual({ words: "Not reviewed yet", due: true });
    const at = (day: string) => reviewLine({ ...emptyPlan(), reviewed: day }, TODAY);
    expect(at(TODAY)).toEqual({ words: "Reviewed today", due: false });
    expect(at("2026-12-23")).toEqual({ words: "Last reviewed yesterday", due: false });
    expect(at("2026-12-18")).toEqual({ words: "Last reviewed 6 days ago", due: false });
    expect(at("2026-12-17")).toEqual({ words: "Last reviewed 7 days ago", due: true });
    expect(markReviewed(emptyPlan(), TODAY).reviewed).toBe(TODAY);
  });

  it("counts whole days across a daylight-saving change and a year end", () => {
    // Auckland's clocks moved on 2026-09-27 and move back on 2027-04-04
    expect(daysBetween("2026-09-26", "2026-09-28")).toBe(2);
    expect(daysBetween("2027-04-03", "2027-04-05")).toBe(2);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
  });
});

describe("the plan as it is kept", () => {
  it("round-trips entries, contexts and the review date", () => {
    let plan = placeInContext(emptyPlan(), "a", "s-desk");
    plan = setNotBefore(place(plan, "b", "someday"), "b", "2027-03-01", TODAY);
    plan = addContext(plan, "Workshop", "c1");
    plan = markReviewed(plan, TODAY);
    expect(parsePlan(planJson(plan))).toEqual(plan);
  });

  it("reads rubbish as an empty plan, never throws", () => {
    for (const raw of ["", "   ", "{", "null", "[]", '"x"', '{"e":7,"c":"no","r":5}']) expect(parsePlan(raw)).toEqual(raw.includes('"c":"no"') ? emptyPlan() : emptyPlan());
    expect(parsePlan(undefined)).toEqual(emptyPlan());
    // one bad entry does not take the others with it
    const plan = parsePlan('{"e":{"a":{"l":"n"},"b":{"l":"zz"},"c":7,"d":{"l":"w","b":"not a day"}},"r":"2026-13-99x"}');
    expect(plan.entries).toEqual({ a: { list: "next" }, d: { list: "waiting" } });
    expect(plan.reviewed).toBe("");
  });

  it("refuses a plan too large for its column", () => {
    expect(saveRefusal(emptyPlan())).toBe("");
    let plan = emptyPlan();
    const entries: Plan["entries"] = {};
    for (let i = 0; i < 3000; i++) entries[`00000000-0000-0000-0000-${String(i).padStart(12, "0")}`] = { list: "next", ctx: "s-desk" };
    plan = { ...plan, entries };
    expect(saveRefusal(plan)).not.toBe("");
  });
});

describe("keeping the plan tidy at a save", () => {
  const base = (): Plan => {
    let plan = placeInContext(emptyPlan(), "open", "s-desk");
    plan = place(plan, "gone", "next");
    plan = place(plan, "notmine", "next");
    plan = place(plan, "cancelled", "waiting");
    plan = place(plan, "closedToday", "next");
    plan = place(plan, "closedLongAgo", "next");
    plan = setNotBefore(place(plan, "pastDay", "someday"), "pastDay", "2026-12-30", TODAY);
    return plan;
  };
  const mine = (): LtkAction[] => {
    const cancelled = act("cancelled");
    cancelled.status = "cancelled";
    const closedToday = act("closedToday");
    closedToday.status = "done";
    closedToday.doneAt = "2026-12-24T03:00:00.000Z";
    const closedLongAgo = act("closedLongAgo");
    closedLongAgo.status = "done";
    closedLongAgo.doneAt = "2026-12-10T03:00:00.000Z";
    return [act("open"), act("notmine", "2027-01-15", ["other"]), cancelled, closedToday, closedLongAgo, act("pastDay")];
  };

  it("drops what is no longer the person's, cancelled, or closed for more than a day", () => {
    const out = tidy(base(), mine(), ME, TODAY);
    expect(Object.keys(out.entries).sort()).toEqual(["closedToday", "open", "pastDay"]);
  });

  it("keeps an action closed today, so Undo finds its place", () => {
    expect(tidy(base(), mine(), ME, TODAY).entries.closedToday).toEqual({ list: "next" });
    // and a day later too; two days later it goes
    expect(tidy(base(), mine(), ME, "2026-12-25").entries.closedToday).toBeDefined();
    expect(tidy(base(), mine(), ME, "2026-12-26").entries.closedToday).toBeUndefined();
  });

  it("drops a not before day that has passed and a context that is gone", () => {
    const later = tidy(base(), mine(), ME, "2026-12-30");
    expect(later.entries.pastDay).toEqual({ list: "someday" });
    const noDesk = tidy(removeContext(base(), "s-floor"), mine(), ME, TODAY);
    expect(noDesk.entries.open).toEqual({ list: "next", ctx: "s-desk" });
    const raw: Plan = { ...base(), contexts: [] };
    expect(tidy(raw, mine(), ME, TODAY).entries.open).toEqual({ list: "next" });
  });
});

describe("raised by you, held by others", () => {
  it("lists open actions someone else holds, by due date, and never the person's own", () => {
    const own = act("own", "2027-01-01", [ME]);
    const shared = act("shared", "2027-01-01", [ME, "sam"]);
    const b = act("b", "2027-02-01", ["sam"]);
    const a = act("a", "2027-01-05", ["jo"]);
    const done = act("done", "2027-01-01", ["jo"]);
    done.status = "done";
    const nobody = act("nobody", "2027-01-01", []);
    expect(heldByOthers([own, shared, b, a, done, nobody], ME).map((x) => x.id)).toEqual(["a", "b"]);
  });
});

describe("a day in words", () => {
  it("says the day and month, and the year when it is not this one", () => {
    expect(dayWords("2026-12-30", TODAY)).toBe("30 Dec");
    expect(dayWords("2027-01-05", TODAY)).toBe("5 Jan 2027");
    expect(dayWords("soon", TODAY)).toBe("");
  });
});
