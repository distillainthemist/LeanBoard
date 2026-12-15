// WHERE A BOARD STANDS: the organisation a meeting board belongs to,
// and — on a board several teams share — the team on shift for one
// occurrence. Asked by every card that is a window onto an
// organisation (Problems, Messages); worked out here once, over the
// one place a board's roster is decided (`boards.ts`), never in a card.

import { parseMeetingInfo } from "../../../shared/schema/meeting";
import { OrgRef, orgRef } from "../../../shared/schema/orgAddress";
import { getBoard, teamsOnShift } from "./boards";
import type { BoardSummary } from "./mappers";
import { siteCompanies } from "./config";

export interface BoardPlace {
  board: BoardSummary | null;
  /** The board's own organisation; null when it has no site. Its
   *  meeting settings say it down to its team; an older board's row
   *  knows site and department only. */
  org: OrgRef | null;
  /** The team on shift for this occurrence, on a board teams share: the
   *  one team on its place, or, where two hold it, the viewer's own
   *  (cards proposal, piece 1 walk, item 7). Undefined otherwise. */
  shift: OrgRef | undefined;
}

export async function boardPlace(boardId: string, instanceWhen: string, viewerWhoId: string): Promise<BoardPlace> {
  const [board, companies] = await Promise.all([getBoard(boardId).catch(() => null), siteCompanies().catch(() => ({}) as Record<string, string>)]);
  const at = board ? parseMeetingInfo(board.occurrenceSettingsRaw)?.org : undefined;
  const site = at?.site || board?.site || "";
  const org = site === "" ? null : orgRef(companies[site] ?? "", site, at?.department ?? board?.department ?? "", at?.area ?? board?.area ?? "", at?.team ?? board?.team ?? "");
  let shift: OrgRef | undefined;
  if (org && board && org.team === "" && instanceWhen !== "") {
    const on = await teamsOnShift(board, instanceWhen).catch(() => ({ place: "", teams: [] as { department: string; area: string; team: string }[] }));
    let pick = on.teams.length === 1 ? on.teams[0] : undefined;
    if (on.teams.length > 1) {
      const { teamMembers } = await import("./people");
      const seat = (await teamMembers().catch(() => new Map())).get(viewerWhoId) as { site: string; department: string; area: string; team: string } | undefined;
      pick = seat && seat.site === org.site ? on.teams.find((t) => t.department === seat.department && t.area === seat.area && t.team.toLowerCase() === seat.team.toLowerCase()) : undefined;
    }
    if (pick) shift = orgRef(org.company, org.site, pick.department, pick.area, pick.team);
  }
  return { board, org, shift };
}
