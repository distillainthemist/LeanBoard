// WHICH meeting of its board a record is (2026-12-29; the data review's
// step 2, item 1). A key in Dataverse refuses a second record of one
// meeting, and this is what the two would have in common. Pure.
//
// It is the SCHEDULE'S rule, not the minute's (`matchRecord` in
// shared/schema/recurrence.ts): a planned meeting is its board and its
// DAY, and a check-in later that day shares the day's record; where the
// ritual runs two shifts, the day has one record for each. An ad-hoc
// meeting stands outside the cadence and is its own minute. Until this,
// one person starting the meeting and another its check-in made two
// records, and the schedule showed one of them.

interface Meeting {
  when: string; // ISO, the ritual's own local time written as Z
  isAdhoc: boolean;
}

export function meetingKey(m: Meeting, shiftly: boolean): string {
  if (m.isAdhoc) return `adhoc|${m.when.slice(0, 16)}`;
  const day = m.when.slice(0, 10);
  if (!shiftly) return day;
  const hour = Number(m.when.slice(11, 13));
  return `${day}|${hour >= 6 && hour < 18 ? "D" : "N"}`;
}

/** The record already made of this meeting, whoever made it, and at
 *  whatever minute. `but`: a record that is not to count (the one being
 *  moved). */
export function sameMeeting<T extends Meeting & { id: string }>(all: T[], m: Meeting, shiftly: boolean, but = ""): T | null {
  const key = meetingKey(m, shiftly);
  return all.find((i) => i.id !== but && meetingKey(i, shiftly) === key) ?? null;
}

/** A meeting's own place in an address: its time, for a person to read,
 *  and its record. Two records of one meeting can carry the same minute,
 *  and a time alone went back to the first of them. */
export const meetingAt = (m: { id: string; when: string }): string => (m.id === "" ? m.when.slice(0, 16) : `${m.when.slice(0, 16)}~${m.id}`);

/** The record an address names: by its id, else (an older link, or one
 *  from the hub, which knows only the time) by its minute. */
export function meetingOf<T extends { id: string; when: string }>(all: T[], at: string): T | undefined {
  const [iso, id = ""] = at.split("~");
  if (iso === "") return undefined;
  return (id === "" ? undefined : all.find((i) => i.id === id)) ?? all.find((i) => i.when.startsWith(iso.slice(0, 16)));
}

/** Whether a ritual runs two shifts a day, from its stored settings. */
export function isShiftly(occurrenceSettingsRaw: string): boolean {
  try {
    const config = (JSON.parse(occurrenceSettingsRaw || "{}") as { config?: { category?: unknown } }).config;
    return String(config?.category ?? "").trim().toLowerCase() === "shiftly";
  } catch {
    return false;
  }
}

/** A card's row within its meeting; "" = the living row. */
export const rowKey = (instanceGuid: string, cardId: string): string => `${instanceGuid === "" ? "live" : instanceGuid}|${cardId}`;
