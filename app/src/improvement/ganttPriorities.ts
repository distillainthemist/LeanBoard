// The Initiatives Gantt card following the priorities (report 7, issue
// review 2026-12-08). The card took every active initiative of the
// board's site or department and drew actions under each; it could not
// follow the priorities. Two of its three new settings are decided here,
// pure: WHICH initiatives are "under a priority", and under which one an
// initiative sits when the card groups by priority. The card
// (ganttCard.ts) reads the priorities; the Gantt (gantt.ts) only draws.

export interface GanttPriority {
  id: string;
  title: string;
}

export interface GanttPriorityGroup {
  /** The priority's id — "" for the initiatives under no priority. */
  id: string;
  title: string;
  initiativeIds: string[];
}

/** The words of the last group, when "All" is chosen with the grouping. */
export const NOT_UNDER_A_PRIORITY = "Not under a priority";

type Linked = { id: string; priorities: { priorityId: string; primary: boolean }[] };

/**
 * The ONE priority an initiative sits under on this card: its PRIMARY,
 * when that is one of the org's priorities; else the first of its links
 * that is. "" = under none of them. (An initiative linked to two shows
 * once — Ben, 2026-12-09: each heading's count stays true.)
 */
export function priorityOf(i: Linked, orgPriorityIds: ReadonlySet<string>): string {
  const primary = i.priorities.find((l) => l.primary && orgPriorityIds.has(l.priorityId));
  if (primary) return primary.priorityId;
  return i.priorities.find((l) => orgPriorityIds.has(l.priorityId))?.priorityId ?? "";
}

/** Only the initiatives under one of the org's priorities. */
export function underAPriority<I extends Linked>(initiatives: I[], priorities: GanttPriority[]): I[] {
  const ids = new Set(priorities.map((p) => p.id));
  return initiatives.filter((i) => priorityOf(i, ids) !== "");
}

/**
 * The heading rows: a group a priority, in the order given (the
 * matrix's), each with its initiatives in the order given. A priority
 * with no initiative here is not drawn. Initiatives under none come
 * last, under "Not under a priority".
 */
export function priorityGroups(initiatives: Linked[], priorities: GanttPriority[]): GanttPriorityGroup[] {
  const ids = new Set(priorities.map((p) => p.id));
  const by = new Map<string, string[]>();
  for (const i of initiatives) {
    const at = priorityOf(i, ids);
    by.set(at, [...(by.get(at) ?? []), i.id]);
  }
  const out: GanttPriorityGroup[] = [];
  for (const p of priorities) {
    const mine = by.get(p.id);
    if (mine && mine.length > 0) out.push({ id: p.id, title: p.title, initiativeIds: mine });
  }
  const loose = by.get("");
  if (loose && loose.length > 0) out.push({ id: "", title: NOT_UNDER_A_PRIORITY, initiativeIds: loose });
  return out;
}

/** One stage of an initiative's bar. */
export interface BarSegment {
  stageId: string;
  name: string;
  from: string; // yyyy-mm-dd, inclusive
  to: string; // yyyy-mm-dd, inclusive
}

const nextDay = (iso: string): string => {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  const n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); // by calendar fields (DST)
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
};

/**
 * An initiative as ONE bar: a segment a stage that has a target date,
 * from the day after the stage before it to its own target. A stage has
 * no stored start, so the first runs from the day the initiative was
 * made (or, where that is unknown or later, is the target day alone).
 * [] = no stage dates: the row is drawn with no bar and says so.
 */
export function initiativeBar(i: { createdAt?: string; snapshot: { stages: { id: string; name: string }[] }; stageTargets: Record<string, string> }): BarSegment[] {
  const out: BarSegment[] = [];
  let from = (i.createdAt ?? "").slice(0, 10);
  for (const st of i.snapshot.stages) {
    const to = (i.stageTargets[st.id] ?? "").slice(0, 10);
    if (to === "") continue;
    const start = from === "" || from > to ? to : from;
    out.push({ stageId: st.id, name: st.name, from: start, to });
    from = nextDay(to);
  }
  return out;
}
