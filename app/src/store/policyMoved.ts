// A card changed between Carry and Shared BRINGS ITS CONTENT ALONG (Ben,
// 2027-01-01: "Bring the content along automatically"; review fault C6).
// Shared shows the board's living record, Carry each meeting's own, and
// nothing moved between them: months of entries gave way to the standard
// content or a blank card, and changed back, the next meeting began blank.
//
//  - Carry to Shared: the newest meeting that holds something becomes the
//    living record. The standard content, which that record was, is
//    replaced; the settings pane says so before Save.
//  - Shared to Carry: the living record stays, and a new meeting whose
//    predecessor holds nothing starts from it, as it always has. A meeting
//    already begun has an empty record of its own, so it is filled.
//
// Clear cards start each meeting afresh by design, and a Read only card is
// what the setup says: neither moves anything.

import { cardRowById, emptyMeetingRow, ensureLiveRow, instanceRow, liveRow, newestDocuments } from "./cards";
import { eachTogether } from "./dv";
import { listInstanceHeads } from "./instances";
import { ManifestSlot, slotPolicy } from "./mappers";
import { openStored } from "./openCard";
import { isActionSurface, isLinkCard, lockedCard } from "./policies";

const says = (json: string): boolean => json.trim() !== "";

/** `was`: the policy before this Save. True: the living record was replaced
 *  by a meeting's content. Not to be asked again once it has answered. */
export async function policyMoved(boardId: string, slot: ManifestSlot, was: ReturnType<typeof slotPolicy>): Promise<boolean> {
  const now = slotPolicy(slot);
  if (was === now || isActionSurface(slot) || isLinkCard(slot) || lockedCard(slot.settings)) return false;

  if (was === "carry" && now === "shared") {
    const meetings = await listInstanceHeads(boardId);
    const newest = (await newestDocuments(boardId, slot.cardId, meetings, 1)).find((r) => says(r.outputJson));
    if (!newest) return false; // no meeting has said anything: the standard content is the start
    const picture = (await cardRowById(newest.id))?.tileSvg ?? "";
    await ensureLiveRow(boardId, slot.cardId, slot.cardType);
    const living = await liveRow(boardId, slot.cardId);
    if (!living) throw new Error("the shared record could not be made");
    await openStored(living, slot.cardType, slot.settings).put({ outputJson: newest.outputJson, tileSvg: picture });
    // an OPEN meeting's own copy is let go now that it is the living
    // record: kept, it would come back, out of date, on the way to Carry,
    // and the next meeting would be copied from it. A closed one is a
    // record and is left; so is any other open meeting, whose words were
    // not moved anywhere
    if (meetings.find((i) => i.id === newest.instanceId)?.status === "open")
      // refused, or its answer lost, it does not fail the Save: tried again
      // that would find an OLDER meeting's content and move that
      await emptyMeetingRow(newest.id).catch((e: unknown) => console.warn("the open meeting kept its copy", e));
    return true;
  }

  if (was === "shared" && now === "carry") {
    const living = await liveRow(boardId, slot.cardId);
    if (!living || !says(living.outputJson)) return false;
    const open = (await listInstanceHeads(boardId)).filter((i) => i.status === "open");
    await eachTogether(open, async (i) => {
      const own = await instanceRow(i.id, slot.cardId);
      if (own && !says(own.outputJson)) await openStored(own, slot.cardType, slot.settings).put({ outputJson: living.outputJson, tileSvg: living.tileSvg });
    });
  }
  return false;
}
