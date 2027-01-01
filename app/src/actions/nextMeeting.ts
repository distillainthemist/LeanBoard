// "Next meeting" among a new action's quick due dates (Ben, 2026-12-29):
// the next one the ritual on screen has planned, after now and after the
// meeting being looked at. Only on a meeting's board or one of its cards.

import { nextPlannedDay } from "../../../shared/schema/recurrence";
import { nowAt } from "../../../shared/schema/siteClock";
import { meetingTime } from "../meetingTime";
import { getBoard } from "../store/boards";
import { getInstance } from "../store/instances";
import { openBoardId, openMeeting } from "./openBoard";

/** When a meeting was planned for never changes under an open card. */
const whens = new Map<string, string>();

/** null: the meeting could not be read, so which is next is not known. */
async function whenOf(meeting: { when: string; id: string }): Promise<string | null> {
  if (meeting.when !== "" || meeting.id === "") return meeting.when;
  const known = whens.get(meeting.id);
  if (known !== undefined) return known;
  const read = await getInstance(meeting.id).catch(() => undefined);
  if (read === undefined) return null;
  const when = read?.when ?? "";
  if (when !== "") whens.set(meeting.id, when);
  return when;
}

export async function nextMeeting(): Promise<string> {
  const id = openBoardId(window.location.hash);
  if (id === null) return "";
  const board = await getBoard(id);
  // an initiative's board has no meetings
  if (board === null || board.kind === "project") return "";
  const when = await whenOf(openMeeting(window.location.hash));
  if (when === null) return "";
  const open = when === "" ? NaN : meetingTime(when);
  return nextPlannedDay(board.occurrenceSettingsRaw, new Date(Math.max(nowAt(board.zone).getTime(), Number.isNaN(open) ? 0 : open)));
}
