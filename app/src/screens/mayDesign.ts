// May the viewer change this board's DESIGN: its layout and its cards'
// standard content? Asked by the two screens that open on a typed address
// and asked nobody (2027-01-01): the designer (`#/setup/<board>`) and a
// board's own card (`#/edit/<board>/live/<card>`), which for a shared card
// is what its meetings are working on.
//
// A ritual by the one rule (`ritualStanding`). An initiative's board is
// changed from the initiative, a template's from the template; their
// designer has no address anybody is given, so it is a super admin's.

import { parseMeetingInfo } from "../../../shared/schema/meeting";
import { currentViewer } from "../runtime";
import type { BoardSummary } from "../store/mappers";
import { viewerPerson } from "../store/people";
import { effectivePerson } from "../viewAs";
import { ritualStanding } from "./ritualScope";

export async function mayDesignBoard(board: Pick<BoardSummary, "site" | "kind" | "occurrenceSettingsRaw">): Promise<boolean> {
  const whoId = currentViewer()?.objectId ?? "";
  // who they are could not be read: not known to be allowed
  const stored = whoId === "" ? null : await viewerPerson(whoId).catch(() => null);
  const me = stored ? effectivePerson(stored) : null;
  if (board.kind === "project") return me?.role === "superadmin";
  const info = parseMeetingInfo(board.occurrenceSettingsRaw);
  return ritualStanding({ role: me?.role ?? "user", site: me?.site ?? "", whoId }, { site: board.site, ownerId: info?.owner?.whoId ?? "", alsoSites: (info?.alsoOrgs ?? []).map((o) => o.site) }) === "manage";
}

export const NOT_YOUR_DESIGN = "Only this ritual's owner and its admins can change its board.";
