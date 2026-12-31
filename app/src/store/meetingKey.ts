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

import { shiftAt, Shifts } from "../../../shared/schema/recurrence";

interface Meeting {
  when: string; // ISO, the ritual's own local time written as Z
  isAdhoc: boolean;
}

/** `shifts`: where the ritual's day divides in two (`shiftsOfSettings`);
 *  null = one meeting a day. */
export function meetingKey(m: Meeting, shifts: Shifts | null): string {
  if (m.isAdhoc) return `adhoc|${m.when.slice(0, 16)}`;
  const day = m.when.slice(0, 10);
  if (shifts === null) return day;
  return `${day}|${shiftAt(shifts, day, Number(m.when.slice(11, 13)), Number(m.when.slice(14, 16))) === "day" ? "D" : "N"}`;
}

/** The record already made of this meeting, whoever made it, and at
 *  whatever minute. `but`: a record that is not to count (the one being
 *  moved). */
export function sameMeeting<T extends Meeting & { id: string }>(all: T[], m: Meeting, shifts: Shifts | null, but = ""): T | null {
  const key = meetingKey(m, shifts);
  return all.find((i) => i.id !== but && meetingKey(i, shifts) === key) ?? null;
}

/** The record of the meeting that was PLANNED for this place and is held
 *  at another (moved, or started late): the place it left is not one to
 *  start a meeting at. */
export function meetingThatLeft<T extends Meeting & { id: string; planned?: string }>(all: T[], m: Meeting, shifts: Shifts | null): T | null {
  if (m.isAdhoc) return null;
  const key = meetingKey(m, shifts);
  return all.find((i) => !i.isAdhoc && i.planned !== undefined && meetingKey({ when: i.planned, isAdhoc: false }, shifts) === key) ?? null;
}

/** A meeting's own place in an address: its time, for a person to read,
 *  and its record. Two records of one meeting can carry the same minute,
 *  and a time alone went back to the first of them. */
export const meetingAt = (m: { id: string; when: string }): string => (m.id === "" ? m.when.slice(0, 16) : `${m.when.slice(0, 16)}~${m.id}`);

/** The record an address names: by its id, else (an older link, or one
 *  from the hub, which knows only the planned time) by its minute, else
 *  the meeting that was planned for that time and has been moved. */
export function meetingOf<T extends Meeting & { id: string; planned?: string }>(all: T[], at: string, shifts: Shifts | null): T | undefined {
  const [iso, id = ""] = at.split("~");
  if (iso === "") return undefined;
  const m = { when: iso, isAdhoc: false };
  return (
    (id === "" ? undefined : all.find((i) => i.id === id)) ??
    all.find((i) => i.when.startsWith(iso.slice(0, 16))) ??
    (iso.length < 16 || sameMeeting(all, m, shifts) !== null ? undefined : (meetingThatLeft(all, m, shifts) ?? undefined))
  );
}

/** A card's row within its meeting; "" = the living row. */
export const rowKey = (instanceGuid: string, cardId: string): string => `${instanceGuid === "" ? "live" : instanceGuid}|${cardId}`;
