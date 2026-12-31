// When a meeting is, as a moment (2026-12-31). A meeting's time is kept
// as the ritual's own local time with a "Z" on the end ("07:00Z" is seven
// in the morning where the meeting is held), in a column Dataverse never
// converts. Read as it is written, `Date.parse` took it for seven in the
// morning in LONDON: in Sydney today's meeting was still to come until
// the evening, so a ritual's link opened yesterday's, and a meeting
// locked eleven hours late. Anything that compares a meeting with now
// asks here. Pure, and it imports nothing: links.ts is in the shell.

/** The moment a stored meeting time names, in milliseconds; NaN when it
 *  names none. */
export function meetingTime(when: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(when);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0)).getTime() : NaN;
}
