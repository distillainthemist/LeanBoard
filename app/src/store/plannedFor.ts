// WHEN A MEETING WAS PLANNED FOR, where it is held at another time
// (2026-12-31): moved to another day, or a weekly one started late, which
// is recorded on the day it is held. The day it left must not be offered
// for starting again, and what the meeting is about goes with it. It is
// kept in the meeting's own copy of its settings (`ben_settingsjson`),
// as `plannedFor`, and is absent on a meeting that is where it was
// planned and on one moved before this. Pure.

/** The name is searched for in Dataverse: see `listMeetings`. */
export const PLANNED_FOR = "plannedFor";

function settingsOf(raw: string): Record<string, unknown> {
  try {
    const o = JSON.parse(raw || "{}") as unknown;
    return o !== null && typeof o === "object" && !Array.isArray(o) ? (o as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** yyyy-mm-ddTHH:MM, "" = where it was planned. */
export function plannedFor(settingsRaw: string): string {
  const v = settingsOf(settingsRaw)[PLANNED_FOR];
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) ? v.slice(0, 16) : "";
}

/** The settings with the time it was planned for; "" takes it out. */
export function withPlannedFor(settingsRaw: string, when: string): string {
  if (when === "" && plannedFor(settingsRaw) === "") return settingsRaw;
  const { [PLANNED_FOR]: _was, ...rest } = settingsOf(settingsRaw);
  return JSON.stringify(when === "" ? rest : { ...rest, [PLANNED_FOR]: when.slice(0, 16) });
}
