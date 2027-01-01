// WHICH meeting a board opens on when nothing named one (Ben, 2027-01-02):
// its link, "Open" in Settings > Rituals, a ritual's name on Home. Pure.
//
// - A day with a meeting: that day's, the closest of them where there are
//   several. One nobody has started yet is asked about ("Start this
//   meeting?"), as My day does.
// - A ritual by shift: the shift it IS, not the day it is, or a night crew
//   would lose its own meeting at midnight. The next shift's counts once
//   it has been started.
// - Any other day: the closest meeting that HAS BEEN STARTED, before or
//   after now. Never one nobody has started: whoever only came to look
//   would be asked to start a meeting weeks away ("Only started meetings").
//
// It was the latest one whose time had come, so a 07:00 meeting started at
// 06:40 was passed over for the day before's, locked.
//
// `now` is the ritual's own clock (`nowAt`, shared/schema/siteClock.ts).

import { cadenceFromConfig, generateInstances, parseExistingMeetings, startOfDay } from "../../../shared/schema/recurrence";
import type { ExistingMeeting, MeetingInstance } from "../../../shared/schema/recurrence";
import { meetingTime } from "../meetingTime";
import { meetingAt } from "./meetingKey";

interface Held {
  id: string;
  when: string;
  isAdhoc: boolean;
  planned?: string;
  status?: string;
}

interface Candidate {
  /** The moment of its time. */
  t: number;
  /** Its place in the board's address. */
  at: string;
}

const SHIFT_MS = 12 * 3_600_000;

/** A board's records, as the schedule's engine takes them. */
export function existingOf(records: Held[]): ExistingMeeting[] {
  return parseExistingMeetings(
    JSON.stringify(
      records.map((i) => ({ date: i.when, recordId: i.id, planned: i.planned ?? "", adhoc: i.isAdhoc, closed: i.status === "closed" }))
    )
  );
}

/** The closest to now; of two as close, the one that was. */
function closest(list: Candidate[], now: number): string {
  return [...list].sort((a, b) => Math.abs(a.t - now) - Math.abs(b.t - now) || a.t - b.t)[0]?.at ?? "";
}

/** The ritual's cadence; null when it has none (an initiative's board):
 *  `parseCategory` would call it daily. */
function cadenceOf(raw: string, now: Date): ReturnType<typeof cadenceFromConfig> | null {
  try {
    const config = ((JSON.parse(raw) as { config?: unknown } | null)?.config ?? {}) as Record<string, unknown>;
    return String(config.category ?? "").trim() === "" ? null : cadenceFromConfig(config, startOfDay(now));
  } catch {
    return null;
  }
}

/** The address of the meeting to open on: a record's, or the planned time
 *  of today's that nobody has started; "" = none, and the board opens with
 *  its schedule showing. `mayStart` false: a door that only shows (an
 *  action's link) is never answered with a meeting to start. */
export function openingMeeting(records: Held[], occurrenceSettingsRaw: string, now: Date, mayStart: boolean): string {
  const at = now.getTime();
  const started: Candidate[] = records.map((r) => ({ t: meetingTime(r.when), at: meetingAt(r) })).filter((c) => !Number.isNaN(c.t));
  const cadence = cadenceOf(occurrenceSettingsRaw, now);

  let from = startOfDay(now).getTime();
  let to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - 1;
  let toStart: MeetingInstance[] = [];
  if (cadence !== null) {
    const timeOf = (r: MeetingInstance): number => meetingTime(`${r.date}T${r.time}`);
    const rows = generateInstances({ ...cadence, finalDate: startOfDay(now), daysPrior: 1 }, existingOf(records), now).filter((r) => !r.adhoc);
    if (cadence.category === "shiftly") {
      const on = rows
        .filter((r) => timeOf(r) <= at && at - timeOf(r) < SHIFT_MS)
        .sort((a, b) => timeOf(b) - timeOf(a))[0];
      if (on) {
        from = timeOf(on);
        to = from + SHIFT_MS; // the next shift's own minute is in it
        toStart = [on];
      }
    } else {
      toStart = rows.filter((r) => timeOf(r) >= from && timeOf(r) <= to);
    }
    // what the schedule still offers to start, and no more
    toStart = mayStart ? toStart.filter((r) => r.recordId === "" && (r.status === "planned" || r.late === true)) : [];
  }
  const nowOn = [...started.filter((c) => c.t >= from && c.t <= to), ...toStart.map((r) => ({ t: meetingTime(r.iso), at: r.iso }))];
  return closest(nowOn.length > 0 ? nowOn : started, at);
}
